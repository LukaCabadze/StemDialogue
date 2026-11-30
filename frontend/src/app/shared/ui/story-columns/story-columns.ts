import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { ViewportScroll } from '../../../core/browser/viewport-scroll.service';
import { StoryCard } from '../story-card/story-card';
import { StoryItem, storyRatio } from '../story-card/story-card.model';

/** Below this width the stories form one column in reading order. */
const TWO_COLUMNS_FROM = 900;
/** Placeholder shapes cycle so cards without pictures still vary in height. */
const FALLBACK_RATIOS = [4 / 3, 4 / 5, 16 / 10, 1];

interface Placed {
  readonly item: StoryItem;
  readonly fallbackRatio: number;
}

/**
 * Two staggered columns of story cards (the right one starts lower). Each card goes to the column
 * that is currently shorter, estimated from the picture's shape, so the columns stay balanced.
 * Content marked `storyIntro` opens the left column.
 */
@Component({
  selector: 'sd-story-columns',
  imports: [StoryCard],
  templateUrl: './story-columns.html',
  styleUrl: './story-columns.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-single]': 'columns().length === 1' },
})
export class StoryColumns {
  private readonly viewport = inject(ViewportScroll);

  readonly items = input.required<readonly StoryItem[]>();
  /** Estimated height of the intro block, in column widths (0 when there is none). */
  readonly introHeight = input(0);

  protected readonly columns = computed<readonly (readonly Placed[])[]>(() => {
    const placed = this.items().map((item, index) => ({ item, fallbackRatio: FALLBACK_RATIOS[index % FALLBACK_RATIOS.length] }));
    if (this.viewport.width() < TWO_COLUMNS_FROM) {
      return [placed];
    }

    // Heights in column widths: picture + roughly half a width of text; the right column starts lower.
    const heights = [this.introHeight(), 0.15];
    const columns: Placed[][] = [[], []];
    for (const entry of placed) {
      const target = heights[0] <= heights[1] ? 0 : 1;
      columns[target].push(entry);
      heights[target] += 1 / storyRatio(entry.item, entry.fallbackRatio) + 0.55;
    }
    return columns;
  });
}
