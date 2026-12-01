import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Copies each column header of every `table.adm-table` under the host into its cells' `data-label`.
 * On phones the tables stack into cards and show those labels beside each value (see admin-layout.scss),
 * so list pages stay readable without per-template markup. Rows rendered later are labelled too.
 */
@Directive({ selector: '[admTableLabels]' })
export class TableLabels {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer: MutationObserver | null = null;
  private frame = 0;

  constructor() {
    afterNextRender(() => {
      this.observer = new MutationObserver(() => this.schedule());
      this.observer.observe(this.host, { childList: true, subtree: true });
      this.label();
    });
    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      cancelAnimationFrame(this.frame);
    });
  }

  private schedule(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.label());
  }

  private label(): void {
    for (const table of Array.from(this.host.querySelectorAll<HTMLTableElement>('table.adm-table'))) {
      const headers = Array.from(table.tHead?.rows[0]?.cells ?? []).map((th) => th.textContent?.trim() ?? '');
      for (const body of Array.from(table.tBodies)) {
        for (const row of Array.from(body.rows)) {
          let column = 0;
          for (const cell of Array.from(row.cells)) {
            const label = cell.colSpan > 1 ? '' : (headers[column] ?? '');
            if (cell.dataset['label'] !== label) {
              cell.dataset['label'] = label;
            }
            column += cell.colSpan;
          }
        }
      }
    }
  }
}
