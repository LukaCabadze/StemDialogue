import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { PagesApi } from '../../../core/api/pages.api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ContactPageDto } from '../../../core/models';
import { ProjectContext } from '../../../core/project/project-context.service';
import { SeoService } from '../../../core/seo/seo.service';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { PageHero } from '../../../shared/ui/page-hero/page-hero';
import { ContactBoard } from '../contact-board/contact-board';

/** Contact page: the interactive School2University contact board. */
@Component({
  selector: 'sd-contact-page',
  imports: [ContactBoard, ErrorState, LoadingState, PageHero],
  templateUrl: './contact-page.html',
  styleUrl: './contact-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactPage {
  private readonly api = inject(PagesApi);
  private readonly seo = inject(SeoService);
  private readonly languages = inject(LanguageService);
  private readonly project = inject(ProjectContext);

  protected readonly contact = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.languages.language() }),
    stream: ({ params }) => this.api.getContact(params.slug),
  });

  protected readonly data = computed<ContactPageDto | null>(() => (this.contact.hasValue() ? this.contact.value() : null));

  constructor() {
    effect(() => {
      const contact = this.data();
      if (contact) {
        this.seo.apply(contact.page.seo);
      }
    });
  }
}
