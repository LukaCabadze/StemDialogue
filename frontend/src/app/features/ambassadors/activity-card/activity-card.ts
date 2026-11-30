import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageService } from '../../../core/i18n/language.service';
import { SchoolActivityCardDto } from '../../../core/models';
import { coverVariantFor } from '../../../core/util/cover-variant';
import { SdDatePipe } from '../../../shared/pipes/sd-date.pipe';
import { CoverArt } from '../../../shared/ui/cover-art/cover-art';
import { Icon } from '../../../shared/ui/icon/icon';

const CLIP_COLORS = ['#8f9bb0', 'var(--sd-blue)', 'var(--sd-pink)', '#f2b91c'];

/** Small stable number from a string, so each card keeps the same clip between visits. */
function hash(value: string): number {
  let h = 0;
  for (const char of value) {
    h = (h * 31 + char.charCodeAt(0)) >>> 0;
  }
  return h;
}

/** School initiative card: a paper clip on top, cover, school · region, date, title and summary. */
@Component({
  selector: 'sd-activity-card',
  imports: [RouterLink, SdDatePipe, CoverArt, Icon],
  templateUrl: './activity-card.html',
  styleUrl: './activity-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityCard {
  protected readonly language = inject(LanguageService).language;

  readonly activity = input.required<SchoolActivityCardDto>();

  /** Every card gets its own clip colour, position along the top edge and tilt. */
  protected readonly clipStyle = computed(() => {
    const h = hash(this.activity().slug);
    return {
      '--clip-color': CLIP_COLORS[h % CLIP_COLORS.length],
      '--clip-left': `${10 + ((h >>> 3) % 70)}%`,
      '--clip-tilt': `${((h >>> 7) % 21) - 10}deg`,
    };
  });

  protected readonly variant = computed(() => coverVariantFor(this.activity().slug, 1));
  protected readonly place = computed(() =>
    [this.activity().schoolName, this.activity().region].filter((part) => !!part).join(' · '),
  );
}
