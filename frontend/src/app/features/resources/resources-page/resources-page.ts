import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { ResourcesApi } from '../../../core/api/resources.api';
import { DateFormatService } from '../../../core/i18n/date-format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ResourceType } from '../../../core/models';
import { pagedResource } from '../../../core/paging/paged-resource';
import { ProjectContext } from '../../../core/project/project-context.service';
import { SeoService } from '../../../core/seo/seo.service';
import { coverVariantAt } from '../../../core/util/cover-variant';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ChipOption } from '../../../shared/ui/filter-chips/filter-chips';
import { LoadMore } from '../../../shared/ui/load-more/load-more';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { SearchBox } from '../../../shared/ui/search-box/search-box';
import { StoryItem } from '../../../shared/ui/story-card/story-card.model';
import { StoryColumns } from '../../../shared/ui/story-columns/story-columns';
import { StoryFilters } from '../../../shared/ui/story-filters/story-filters';
import { ResourceConsole } from '../resource-console/resource-console';

const ALL = 'all';
const PAGE_SIZE = 12;
const TYPES: readonly ResourceType[] = ['Presentation', 'Video', 'Document', 'Photo', 'Link'];

/**
 * Resource library: the console on top (videos play on its screen, ◀ ▶ switch the type, A / B step
 * through materials), then the same materials as staggered stories with type chips and search.
 * Console and list share the filter (`?type=Video&q=…`).
 */
@Component({
  selector: 'sd-resources-page',
  imports: [EmptyState, ErrorState, LoadMore, LoadingState, ResourceConsole, SearchBox, StoryColumns, StoryFilters],
  templateUrl: './resources-page.html',
  styleUrl: './resources-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResourcesPage {
  private readonly api = inject(ResourcesApi);
  private readonly dates = inject(DateFormatService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);
  private readonly languages = inject(LanguageService);
  private readonly project = inject(ProjectContext);
  protected readonly text = this.languages.text;

  // Query parameters.
  readonly type = input<string>();
  readonly q = input<string>();

  protected readonly selectedType = computed(() => TYPES.find((type) => type === this.type()) ?? null);

  /** The page title split into letters for the animated headline above the console. */
  protected readonly titleLetters = computed(() => Array.from(this.text().resources.title));

  protected readonly typeOptions = computed<readonly ChipOption[]>(() => {
    const copy = this.text().resources;
    return [{ value: ALL, label: copy.allTypes }, ...TYPES.map((type) => ({ value: type, label: copy.types[type] }))];
  });

  protected readonly resources = pagedResource({
    query: () => ({
      slug: this.project.slug(),
      language: this.languages.language(),
      type: this.selectedType() ?? undefined,
      q: this.q() || undefined,
    }),
    load: (query, page) => this.api.list(query.slug, { type: query.type, q: query.q, page, pageSize: PAGE_SIZE }),
  });

  protected readonly stories = computed<readonly StoryItem[]>(() => {
    const copy = this.text().resources;
    return this.resources.items().map((item, index) => {
      const source = item.author?.fullName ?? item.authorName ?? item.event?.title ?? null;
      const date = this.dates.format(item.publishedAt, 'long');
      return {
        key: item.slug,
        path: item.path,
        image: item.type === 'Photo' && item.file?.kind === 'Image' ? item.file : item.thumbnail,
        variant: coverVariantAt(index),
        label: item.typeLabel,
        title: item.title,
        meta: [source, date].filter(Boolean).join(' · ') || null,
        text: item.description,
        linkLabel: copy.more,
        playable: item.type === 'Video',
      };
    });
  });

  constructor() {
    effect(() => {
      const copy = this.text().resources;
      this.seo.apply({ title: copy.title, description: copy.lead, canonicalPath: this.project.path('resources') });
    });
  }

  protected selectType(value: string | null): void {
    this.updateQuery({ type: value && value !== ALL ? value : null });
  }

  protected search(q: string): void {
    this.updateQuery({ q: q || null });
  }

  private updateQuery(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
      // Only the filter changed: keep the reader (and the console) where they are instead of jumping to the top.
      scroll: 'manual',
    });
  }
}
