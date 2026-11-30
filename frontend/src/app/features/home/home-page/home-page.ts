import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, effect, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

import { HomeApi } from '../../../core/api/home.api';
import { PagesApi } from '../../../core/api/pages.api';
import { LanguageService } from '../../../core/i18n/language.service';
import { AboutDto, HomeDto } from '../../../core/models';
import { ProjectContext } from '../../../core/project/project-context.service';
import { SeoService } from '../../../core/seo/seo.service';
import { SiteStore } from '../../../core/site/site.store';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { HomeAbout } from '../home-about/home-about';
import { HomeHero } from '../home-hero/home-hero';
import { HomePartners } from '../home-partners/home-partners';

/**
 * Project home page: the hero, "about the project" (`#about`) and the partners journey (`#partners`).
 * Content with a page of its own (STEM Saturdays, news, resources, people, ambassadors) is reached
 * from the navigation instead of being repeated here.
 */
@Component({
  selector: 'sd-home-page',
  imports: [ErrorState, LoadingState, HomeAbout, HomeHero, HomePartners],
  templateUrl: './home-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly homeApi = inject(HomeApi);
  private readonly pagesApi = inject(PagesApi);
  private readonly seo = inject(SeoService);
  private readonly language = inject(LanguageService).language;
  private readonly project = inject(ProjectContext);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment, { initialValue: null });
  protected readonly site = inject(SiteStore);
  private scrolledTo: string | null = null;

  protected readonly home = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.language() }),
    stream: ({ params }) => this.homeApi.getHome(params.slug),
  });

  private readonly about = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.language() }),
    stream: ({ params }) => this.pagesApi.getAbout(params.slug),
  });

  protected readonly data = computed<HomeDto | null>(() => (this.home.hasValue() ? this.home.value() : null));
  protected readonly aboutData = computed<AboutDto | null>(() => (this.about.hasValue() ? this.about.value() : null));
  protected readonly hasPartners = computed(() => {
    const funding = this.data()?.funding;
    return !!funding && funding.funders.length + funding.partners.length > 0;
  });

  constructor() {
    effect(() => {
      const home = this.data();
      if (home) {
        this.seo.apply(home.seo);
      }
    });

    // The router scrolls to #about / #partners before the sections exist; scroll once they render.
    effect(() => {
      const fragment = this.fragment();
      if (!fragment || fragment === this.scrolledTo || !this.data() || (fragment === 'about' && !this.aboutData())) {
        return;
      }
      this.scrolledTo = fragment;
      afterNextRender(() => this.document.getElementById(fragment)?.scrollIntoView(), { injector: this.injector });
    });
  }
}
