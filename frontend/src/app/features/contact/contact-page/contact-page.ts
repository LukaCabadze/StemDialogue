import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { PagesApi } from '../../../core/api/pages.api';
import { LanguageService } from '../../../core/i18n/language.service';
import { ContactPageDto } from '../../../core/models';
import { ProjectContext } from '../../../core/project/project-context.service';
import { SeoService } from '../../../core/seo/seo.service';
import { displayDomain } from '../../../core/util/external-url';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { Journey, JourneyStop } from '../../../shared/ui/journey/journey';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { PageHero } from '../../../shared/ui/page-hero/page-hero';
import { RichText } from '../../../shared/ui/rich-text/rich-text';

/**
 * Contact page: the same scroll-drawn line as the home page, stopping at each way to reach the
 * project (person, email, phone, address, social links), then the CMS text and a "write to us" button.
 */
@Component({
  selector: 'sd-contact-page',
  imports: [ErrorState, Icon, Journey, LoadingState, PageHero, RichText],
  templateUrl: './contact-page.html',
  styleUrl: './contact-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactPage {
  private readonly api = inject(PagesApi);
  private readonly seo = inject(SeoService);
  private readonly languages = inject(LanguageService);
  private readonly project = inject(ProjectContext);
  protected readonly text = this.languages.text;

  protected readonly contact = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.languages.language() }),
    stream: ({ params }) => this.api.getContact(params.slug),
  });

  protected readonly data = computed<ContactPageDto | null>(() => (this.contact.hasValue() ? this.contact.value() : null));

  protected readonly stops = computed<readonly JourneyStop[]>(() => {
    const data = this.data();
    if (!data) {
      return [];
    }
    const { contact, socialLinks } = data;
    const copy = this.text().contact;
    const stops: JourneyStop[] = [];
    if (contact.person) {
      stops.push({ id: 'person', icon: 'users', name: copy.actions.person, role: copy.person, caption: contact.person });
    }
    if (contact.email) {
      stops.push({
        id: 'email',
        icon: 'mail',
        name: copy.actions.email,
        role: copy.email,
        caption: contact.email,
        href: `mailto:${contact.email}`,
      });
    }
    if (contact.phone) {
      stops.push({
        id: 'phone',
        icon: 'phone',
        name: copy.actions.phone,
        role: copy.phone,
        caption: contact.phone,
        href: `tel:${contact.phone.replace(/\s+/g, '')}`,
      });
    }
    if (contact.address) {
      stops.push({ id: 'address', icon: 'map-pin', name: copy.actions.address, role: copy.address, caption: contact.address });
    }
    for (const social of socialLinks) {
      stops.push({
        id: `social:${social.url}`,
        icon: 'globe',
        name: social.platform,
        role: copy.actions.social,
        detail: displayDomain(social.url),
        href: social.url,
        external: true,
      });
    }
    return stops;
  });

  constructor() {
    effect(() => {
      const contact = this.data();
      if (contact) {
        this.seo.apply(contact.page.seo);
      }
    });
  }
}
