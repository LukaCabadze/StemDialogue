import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

import { ViewportScroll } from '../../../core/browser/viewport-scroll.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { Icon } from '../icon/icon';
import { IconName } from '../icon/icon-paths';
import { journeyLayout } from './journey.path';

/** One stop on the line: a tile on the curve, a big word next to it and a caption pill. */
export interface JourneyStop {
  readonly id: string;
  /** Big word that pops up beside the tile. */
  readonly name: string;
  /** Small pink overline in the pill. */
  readonly role: string;
  /** Main pill text, always shown. */
  readonly caption?: string | null;
  /** Secondary pill text, hidden on phones to keep the pill short. */
  readonly note?: string | null;
  /** Small trailing line (e.g. a domain). */
  readonly detail?: string | null;
  /** Makes the pill a link. */
  readonly href?: string | null;
  /** Opens in a new tab (adds ↗). */
  readonly external?: boolean;
  /** Tile content: an image, else an icon, else short text. */
  readonly logo?: string | null;
  readonly logoAlt?: string;
  readonly icon?: IconName | null;
  readonly nodeText?: string;
}

interface PlacedStop {
  readonly stop: JourneyStop;
  /** Node position in pixels inside the track. */
  readonly x: number;
  readonly y: number;
  /** Which side of the node the big name sits on. */
  readonly side: 'left' | 'right';
}

/** The line is drawn up to this point of the viewport (0 = top, 1 = bottom). */
const READ_LINE = 0.62;
/** `fromTop` mode: px of line drawn per px scrolled until the tip reaches the read line. */
const CATCH_UP = 3;

/**
 * Scroll story modelled on two26.studio's services line: a thick, smooth blue curve with loops
 * draws itself down the page as you scroll, and each stop's tile, big word and caption pop in
 * when the line reaches it. Used for the home page partners and the contact page.
 */
@Component({
  selector: 'sd-journey',
  imports: [Icon, NgTemplateOutlet],
  templateUrl: './journey.html',
  styleUrl: './journey.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-static]': 'scroll.reducedMotion()',
  },
})
export class Journey {
  protected readonly scroll = inject(ViewportScroll);
  protected readonly text = inject(LanguageService).text;

  readonly stops = input.required<readonly JourneyStop[]>();
  /**
   * For a line at the top of a page: start fully undrawn (no stops shown) and draw it with the
   * page scroll, so every stop is reached by the bottom of the page.
   */
  readonly fromTop = input(false);
  /** Moves the line left by this share of the width (desktop only), e.g. 0.15 to centre it. */
  readonly shift = input(0);

  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly line = viewChild<ElementRef<SVGPathElement>>('line');

  /** Track width in px (measured), so the path is built in real pixels with no distortion. */
  private readonly width = signal(1200);
  /** Samples of (length, y) along the path, used to draw the line exactly down to the read line. */
  private samples: readonly { length: number; y: number }[] = [];
  private totalLength = 1;

  protected readonly isNarrow = computed(() => this.width() < 720);

  /** The two26-style curve scaled to the track, with one node per stop. */
  private readonly layout = computed(() => journeyLayout(this.stops().length, this.width(), this.isNarrow(), this.shift()),
  );

  protected readonly placed = computed<readonly PlacedStop[]>(() => {
    const width = this.width();
    const nodes = this.layout().nodes;
    return this.stops().map((stop, index) => {
      const node = nodes[index]!;
      return {
        stop,
        x: node.x,
        y: node.y,
        // The big name goes on the roomier side of the node.
        side: node.x > width / 2 ? 'left' : 'right',
      };
    });
  });

  protected readonly height = computed(() => this.layout().height);
  protected readonly stroke = computed(() => this.layout().stroke);
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${this.height()}`);
  protected readonly path = computed(() => this.layout().d);

  /** Vertical position of the read line inside the track, in px. */
  private readonly reach = signal(0);

  protected readonly drawn = computed(() => {
    if (this.scroll.reducedMotion()) {
      return 1;
    }
    const reach = this.reach();
    const samples = this.samples;
    // Under 1px counts as nothing, so no sliver of the stroke shows before the first scroll.
    if (samples.length === 0 || reach < 1) {
      return 0;
    }
    const hit = samples.find((sample) => sample.y >= reach);
    return hit ? hit.length / this.totalLength : 1;
  });

  constructor() {
    afterNextRender(() => {
      const element = this.track().nativeElement;
      const observer = new ResizeObserver(() => this.width.set(element.clientWidth || 1200));
      observer.observe(element);
      this.width.set(element.clientWidth || 1200);
    });

    // Re-sample the path whenever its shape changes.
    effect(() => {
      this.path();
      const line = this.line()?.nativeElement;
      if (!line) {
        return;
      }
      queueMicrotask(() => this.sample(line));
    });

    // Follow the page scroll.
    effect(() => {
      const scrollY = this.scroll.y();
      const viewport = this.scroll.height();
      const height = this.height();
      const element = this.track().nativeElement;
      const top = element.getBoundingClientRect().top;
      const readLine = viewport * READ_LINE - top;
      if (this.fromTop()) {
        // Nothing drawn at the top of the page. The tip then runs ahead of the scroll until it
        // catches up with the usual read line (so stops pop in well inside the screen), and the
        // whole line is always drawn by the bottom of the page.
        const maxScroll = element.ownerDocument.documentElement.scrollHeight - viewport;
        const catchUp = Math.min(scrollY * CATCH_UP, readLine);
        const byPageEnd = maxScroll > 0 ? Math.min(1, scrollY / maxScroll) * height : height;
        this.reach.set(Math.max(catchUp, byPageEnd));
        return;
      }
      this.reach.set(readLine);
    });
  }

  protected reached(placed: PlacedStop): boolean {
    return this.scroll.reducedMotion() || this.reach() >= placed.y - 20;
  }

  private sample(line: SVGPathElement): void {
    const total = line.getTotalLength();
    if (!total) {
      return;
    }
    const points: { length: number; y: number }[] = [];
    let maxY = -Infinity;
    const count = 400;
    for (let index = 0; index <= count; index++) {
      const length = (total * index) / count;
      // Keep y monotonic so a short upward wiggle never makes the line jump back.
      maxY = Math.max(maxY, line.getPointAtLength(length).y);
      points.push({ length, y: maxY });
    }
    this.samples = points;
    this.totalLength = total;
    this.reach.update((value) => value + 0.0001);
  }
}
