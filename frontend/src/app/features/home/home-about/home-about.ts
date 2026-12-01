import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';

import { linkScrollRows } from '../../../core/browser/linked-scroll';
import { LanguageService } from '../../../core/i18n/language.service';
import { AboutDto } from '../../../core/models';
import { RichText } from '../../../shared/ui/rich-text/rich-text';
import { MilestoneTimeline } from '../milestone-timeline/milestone-timeline';

/**
 * "About the project" on the home page (`#about`): heading, CMS body, the four story chapters that
 * slide in on scroll, and the clickable stage timeline beside them. On phones both the chapters and the
 * stages are swipeable rows that scroll together.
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

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const chapters = host.querySelector<HTMLElement>('.chapters');
      const stages = host.querySelector<HTMLElement>('sd-milestone-timeline .timeline');
      if (chapters && stages) {
        destroyRef.onDestroy(linkScrollRows(chapters, stages));
      }
    });
  }
}
