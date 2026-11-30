import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n/language.service';
import { AboutDto } from '../../../core/models';
import { RichText } from '../../../shared/ui/rich-text/rich-text';
import { MilestoneTimeline } from '../milestone-timeline/milestone-timeline';

/**
 * "About the project" on the home page (`#about`): heading, CMS body, the four story chapters that
 * slide in on scroll, and the clickable stage timeline beside them.
 */
@Component({
  selector: 'sd-home-about',
  imports: [MilestoneTimeline, RichText],
  templateUrl: './home-about.html',
  styleUrl: './home-about.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { id: 'about' },
})
export class HomeAbout {
  protected readonly text = inject(LanguageService).text;

  readonly about = input.required<AboutDto>();
}
