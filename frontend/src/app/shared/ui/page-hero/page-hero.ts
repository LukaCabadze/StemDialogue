import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Listing-page header. The title is rendered as a screen-reader-only H1 (no visible
 * title/lead banner); projected content (filters, tabs, search) still renders visibly.
 */
@Component({
  selector: 'sd-page-hero',
  templateUrl: './page-hero.html',
  styleUrl: './page-hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHero {
  readonly title = input.required<string>();
}
