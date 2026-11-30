import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { CoverArt } from '../cover-art/cover-art';
import { StoryItem, storyRatio } from './story-card.model';

/** Picture in a thick offset frame, then label, title, meta line, short text and a "read more" link. */
@Component({
  selector: 'sd-story-card',
  imports: [CoverArt, RouterLink],
  templateUrl: './story-card.html',
  styleUrl: './story-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryCard {
  readonly item = input.required<StoryItem>();
  /** Placeholder pictures get varied shapes so the columns do not look uniform. */
  readonly fallbackRatio = input(4 / 3);

  protected readonly ratio = computed(() => storyRatio(this.item(), this.fallbackRatio()));
}
