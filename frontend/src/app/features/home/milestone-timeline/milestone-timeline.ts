import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';

import { ViewportScroll } from '../../../core/browser/viewport-scroll.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { MilestoneDto } from '../../../core/models';

/** A stage becomes active when its top passes this point of the viewport while scrolling. */
const SPY_LINE = 0.45;
/** After a click the scroll spy waits until the smooth scroll has settled. */
const CLICK_LOCK_MS = 900;
/** Centre of the marker relative to the top of its stage, in px (see .marker in the SCSS). */
const MARKER_CENTER = 15;

/**
 * Vertical project timeline. Clicking a stage (card or circle) scrolls it into view and makes it
 * the active one (red circle, highlighted card); while scrolling, the active stage follows the page.
 * A red progress line runs down to the active stage. Done stages are blue, the stage the project is
 * in now keeps a red ring.
 */
@Component({
  selector: 'sd-milestone-timeline',
  templateUrl: './milestone-timeline.html',
  styleUrl: './milestone-timeline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MilestoneTimeline {
  private readonly scroll = inject(ViewportScroll);
  protected readonly text = inject(LanguageService).text;

  readonly milestones = input.required<readonly MilestoneDto[]>();

  private readonly stages = viewChildren<ElementRef<HTMLElement>>('stage');

  /** Selected stage; starts on the stage the project is in now. */
  protected readonly active = linkedSignal(() =>
    Math.max(
      0,
      this.milestones().findIndex((milestone) => milestone.state === 'Current'),
    ),
  );

  /** Height of the red progress line, in px. */
  protected readonly progress = signal(0);

  private lockedUntil = 0;
  /** The swipeable row is brought to the active stage once, on first render; after that the visitor drives it. */
  private positioned = false;

  constructor() {
    // Scroll spy: the active stage follows the page while the user scrolls.
    effect(() => {
      this.scroll.y();
      const viewport = this.scroll.height();
      const stages = this.stages();
      if (stages.length === 0) {
        return;
      }
      untracked(() => {
        if (this.isHorizontal()) {
          return; // Side-by-side stages (tablets, phones) are chosen by tapping, not by page scroll.
        }
        const now = performance.now();
        if (now < this.lockedUntil) {
          // Still the click's smooth scroll: keep the clicked stage while it is moving.
          this.lockedUntil = Math.max(this.lockedUntil, now + 200);
          return;
        }
        if (stages[0]!.nativeElement.getBoundingClientRect().height === 0) {
          return; // Not laid out yet.
        }
        const line = viewport * SPY_LINE;
        let index = -1;
        stages.forEach((stage, position) => {
          if (stage.nativeElement.getBoundingClientRect().top <= line) {
            index = position;
          }
        });
        // At the very bottom of the page the last stages can never reach the line.
        const last = stages[stages.length - 1]!.nativeElement.getBoundingClientRect();
        const doc = document.documentElement;
        if (window.scrollY + viewport >= doc.scrollHeight - 4 && last.top < viewport) {
          index = stages.length - 1;
        }
        if (index >= 0) {
          this.active.set(index);
        }
      });
    });

    // Progress line follows the active stage (and re-measures on resize).
    effect(() => {
      const index = this.active();
      this.scroll.width();
      const stage = this.stages()[index];
      if (stage) {
        this.progress.set(stage.nativeElement.offsetTop + MARKER_CENTER);
        // In the swipeable row, start with the active stage in view (without moving the page).
        untracked(() => {
          const row = stage.nativeElement.parentElement;
          if (row && this.isHorizontal() && !this.positioned) {
            this.positioned = true;
            row.scrollLeft = stage.nativeElement.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft);
          }
        });
      }
    });
  }

  protected select(index: number): void {
    const stage = this.stages()[index]?.nativeElement;
    this.active.set(index);
    this.lockedUntil = performance.now() + CLICK_LOCK_MS;
    const behavior = this.scroll.reducedMotion() ? 'auto' : 'smooth';
    if (this.isHorizontal()) {
      const row = stage?.parentElement;
      row?.scrollTo({ left: stage!.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft), behavior });
    } else {
      stage?.scrollIntoView({ behavior, block: 'center' });
    }
  }

  /**
   * Side-by-side row: as it is swiped (by the visitor or along with the chapters above), the stage at its
   * left edge becomes the active one, so the red dot, card and line follow the swipe.
   */
  protected onRowScroll(): void {
    const stages = this.stages();
    if (!this.isHorizontal() || performance.now() < this.lockedUntil) {
      return;
    }
    const row = stages[0]!.nativeElement.parentElement!;
    const start = row.scrollLeft + parseFloat(getComputedStyle(row).paddingLeft);
    let index = 0;
    let best = Infinity;
    stages.forEach((stage, position) => {
      const distance = Math.abs(stage.nativeElement.offsetLeft - start);
      if (distance < best) {
        best = distance;
        index = position;
      }
    });
    // At the end of the row the last stages can never reach the left edge.
    if (row.scrollLeft >= row.scrollWidth - row.clientWidth - 2) {
      index = stages.length - 1;
    }
    this.active.set(index);
  }

  /** Below 1024px the stages sit side by side in a swipeable row (see the SCSS). */
  private isHorizontal(): boolean {
    const [first, second] = this.stages();
    return !!first && !!second && first.nativeElement.offsetTop === second.nativeElement.offsetTop;
  }
}
