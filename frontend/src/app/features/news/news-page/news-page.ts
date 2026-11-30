import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { of } from 'rxjs';

import { EventsApi } from '../../../core/api/events.api';
import { NewsApi } from '../../../core/api/news.api';
import { DateFormatService } from '../../../core/i18n/date-format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { NewsCategory } from '../../../core/models';
import { pagedResource } from '../../../core/paging/paged-resource';
import { ProjectContext } from '../../../core/project/project-context.service';
import { SeoService } from '../../../core/seo/seo.service';
import { coverVariantAt } from '../../../core/util/cover-variant';
import { SdDatePipe } from '../../../shared/pipes/sd-date.pipe';
import { AtomMark } from '../../../shared/ui/atom-mark/atom-mark';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ChipOption } from '../../../shared/ui/filter-chips/filter-chips';
import { LoadMore } from '../../../shared/ui/load-more/load-more';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { PageHero } from '../../../shared/ui/page-hero/page-hero';
import { StoryItem } from '../../../shared/ui/story-card/story-card.model';
import { StoryColumns } from '../../../shared/ui/story-columns/story-columns';
import { StoryFilters } from '../../../shared/ui/story-filters/story-filters';

const ALL = 'all';
const PAGE_SIZE = 10;
const UPCOMING_COUNT = 4;

/**
 * News as staggered stories: a side panel with category chips (`?category=EventSummary`), the
 * upcoming meetings at the top of the left column (unfiltered view only), then the articles.
 */
@Component({
  selector: 'sd-news-page',
  imports: [
    AtomMark,
    EmptyState,
    ErrorState,
    LoadMore,
    LoadingState,
    PageHero,
    RouterLink,
    SdDatePipe,
    StoryColumns,
    StoryFilters,
  ],
  templateUrl: './news-page.html',
  styleUrl: './news-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsPage {
  private readonly api = inject(NewsApi);
  private readonly eventsApi = inject(EventsApi);
  private readonly dates = inject(DateFormatService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly languages = inject(LanguageService);
  protected readonly project = inject(ProjectContext);
  protected readonly text = this.languages.text;
  protected readonly language = this.languages.language;

  /** Query parameter. */
  readonly category = input<string>();

  private readonly categories = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.languages.language() }),
    stream: ({ params }) => this.api.categories(params.slug),
  });

  protected readonly selected = computed(() => this.category() || ALL);

  protected readonly options = computed<readonly ChipOption[]>(() => {
    const categories = this.categories.hasValue() ? this.categories.value() : [];
    const total = categories.reduce((sum, item) => sum + item.count, 0);
    return [
      { value: ALL, label: this.text().news.allCategories, count: categories.length ? total : null },
      ...categories
        .filter((item) => item.count > 0)
        .map((item) => ({ value: item.value, label: item.label, count: item.count })),
    ];
  });

  protected readonly news = pagedResource({
    query: () => ({
      slug: this.project.slug(),
      language: this.languages.language(),
      category: this.selected() === ALL ? undefined : (this.selected() as NewsCategory),
    }),
    load: (query, page) => this.api.list(query.slug, { category: query.category, page, pageSize: PAGE_SIZE }),
  });

  /** The next meetings, shown above the articles when no category is selected. */
  private readonly upcomingEvents = rxResource({
    params: () => ({ slug: this.project.slug(), language: this.languages.language(), all: this.selected() === ALL }),
    stream: ({ params }) =>
      params.all ? this.eventsApi.list(params.slug, { scope: 'Upcoming', pageSize: UPCOMING_COUNT }) : of(null),
  });

  protected readonly upcoming = computed(() =>
    this.upcomingEvents.hasValue() ? (this.upcomingEvents.value()?.items ?? []) : [],
  );

  protected readonly stories = computed<readonly StoryItem[]>(() => {
    const copy = this.text().news;
    return this.news.items().map((item, index) => ({
      key: item.slug,
      path: item.path,
      image: item.cover,
      variant: coverVariantAt(index),
      label: item.categoryLabel,
      title: item.title,
      meta: this.dates.format(item.publishedAt, 'long'),
      text: item.summary || null,
      linkLabel: copy.readMore,
    }));
  });

  constructor() {
    effect(() => {
      const copy = this.text().news;
      this.seo.apply({ title: copy.title, description: copy.lead, canonicalPath: this.project.path('news') });
    });
  }

  protected selectCategory(value: string | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: value && value !== ALL ? value : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      // Only the filter changed: keep the reader where they are instead of jumping to the top.
      scroll: 'manual',
    });
  }
}
