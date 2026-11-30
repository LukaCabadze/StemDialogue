import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router } from '@angular/router';

import { LanguageService } from '../../../core/i18n/language.service';
import { ResourceCardDto } from '../../../core/models';
import { isTrustedEmbedUrl } from '../../../core/util/external-url';
import { CoverArt } from '../../../shared/ui/cover-art/cover-art';
import { ChipOption } from '../../../shared/ui/filter-chips/filter-chips';

/**
 * The resource library as a handheld console: the screen shows the current material (videos play
 * on it), the D-pad's ◀ ▶ switch the category tab and ▲ ▼ step through materials, A shows the next
 * material and B the previous one, Y opens the material's page and X shows the screen full-screen
 * (closed again with the ✕ in its top-right corner). For touch screens the ◀ ▶ arrows and the tab
 * names on the screen switch categories, and tapping a video starts it.
 * Arrow keys, Space (play) and the A / B / Y / X / Enter keys work while it has focus.
 * Tabs and items come from the page (the same filter as the list below).
 */
@Component({
  selector: 'sd-resource-console',
  imports: [CoverArt],
  templateUrl: './resource-console.html',
  styleUrl: './resource-console.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    tabindex: '0',
    role: 'group',
    '[attr.aria-label]': 'copy().label',
    '(keydown)': 'onKey($event)',
    '(document:fullscreenchange)': 'onFullscreenChange()',
  },
})
export class ResourceConsole {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly router = inject(Router);
  private readonly text = inject(LanguageService).text;
  private readonly screen = viewChild.required<ElementRef<HTMLElement>>('screen');
  protected readonly copy = computed(() => this.text().resources.console);

  readonly tabs = input.required<readonly ChipOption[]>();
  readonly tab = input.required<string>();
  readonly items = input.required<readonly ResourceCardDto[]>();
  readonly hasMore = input(false);
  readonly loading = input(false);
  readonly tabChange = output<string>();
  /** Asked when "next" is pressed on the last loaded item while more exist. */
  readonly loadMore = output<void>();

  protected readonly index = signal(0);
  /** Briefly set to the button that was just used, for the pressed look on keyboard use. */
  protected readonly pressed = signal<string | null>(null);
  private pendingNext = false;

  protected readonly tabIndex = computed(() => Math.max(0, this.tabs().findIndex((option) => option.value === this.tab())));
  /** The screen fits three labels: the previous, current and next tab (wrapping around). */
  protected readonly visibleTabs = computed(() => {
    const tabs = this.tabs();
    if (tabs.length <= 3) {
      return tabs.map((option, i) => ({ option, active: i === this.tabIndex() }));
    }
    return [-1, 0, 1].map((offset) => ({
      option: tabs[(this.tabIndex() + offset + tabs.length) % tabs.length],
      active: offset === 0,
    }));
  });
  protected readonly current = computed(() => this.items()[this.index()] ?? null);

  // Only allow-listed https players are embedded. Keyed on the URL string, so refreshed list data
  // for the same material never hands the iframe a new src (which would restart the video).
  private readonly embedUrl = computed(() => {
    const url = this.current()?.embedUrl;
    return isTrustedEmbedUrl(url) ? url : null;
  });
  protected readonly embed = computed(() => (this.embedUrl() ? this.player() : null));

  /** A video starts only when asked (tap / click / Space), and stops when another material is shown. */
  protected readonly playing = linkedSignal({ source: this.embedUrl, computation: () => false });
  protected readonly player = computed<SafeResourceUrl | null>(() => {
    const url = this.embedUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(`${url}${url.includes('?') ? '&' : '?'}autoplay=1`) : null;
  });

  /** Native full screen, or the in-page fallback where the browser has none (iPhone Safari). */
  private readonly nativeFullscreen = signal(false);
  protected readonly expanded = signal(false);
  protected readonly isFullscreen = computed(() => this.nativeFullscreen() || this.expanded());

  protected readonly picture = computed(() => {
    const item = this.current();
    if (!item) {
      return null;
    }
    return item.type === 'Photo' && item.file?.kind === 'Image' ? item.file : item.thumbnail;
  });

  constructor() {
    // A new tab starts at its first material.
    effect(() => {
      this.tab();
      untracked(() => this.index.set(0));
    });

    // After "load more" finishes, step onto the first new material.
    effect(() => {
      const count = this.items().length;
      untracked(() => {
        if (this.pendingNext && count > this.index() + 1) {
          this.pendingNext = false;
          this.index.update((index) => index + 1);
        }
      });
    });
  }

  protected selectTab(value: string): void {
    if (value !== this.tab()) {
      this.tabChange.emit(value);
    }
  }

  protected play(): void {
    if (this.embedUrl()) {
      this.playing.set(true);
    }
  }

  protected previousTab(): void {
    this.flash('left');
    this.moveTab(-1);
  }

  protected nextTab(): void {
    this.flash('right');
    this.moveTab(1);
  }

  protected next(button: 'a' | 'down' = 'a'): void {
    this.flash(button);
    const count = this.items().length;
    if (this.index() < count - 1) {
      this.index.update((index) => index + 1);
    } else if (this.hasMore()) {
      this.pendingNext = true;
      this.loadMore.emit();
    } else if (count > 0) {
      this.index.set(0);
    }
  }

  protected previous(button: 'b' | 'up' = 'b'): void {
    this.flash(button);
    const count = this.items().length;
    if (count > 0) {
      this.index.update((index) => (index - 1 + count) % count);
    }
  }

  protected open(): void {
    this.flash('y');
    const item = this.current();
    if (item) {
      void this.router.navigateByUrl(item.path);
    }
  }

  protected fullscreen(): void {
    this.flash('x');
    const screen = this.screen().nativeElement;
    if (this.expanded()) {
      this.expanded.set(false);
    } else if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (screen.requestFullscreen) {
      screen.requestFullscreen().catch(() => this.expanded.set(true));
    } else {
      this.expanded.set(true);
    }
  }

  protected onFullscreenChange(): void {
    this.nativeFullscreen.set(document.fullscreenElement === this.screen().nativeElement);
  }

  protected onKey(event: KeyboardEvent): void {
    // Buttons handle their own Enter and Space; shortcuts with modifiers belong to the browser.
    const onButton = event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' ');
    if (onButton || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const actions: Readonly<Record<string, () => void>> = {
      ArrowLeft: () => this.previousTab(),
      ArrowRight: () => this.nextTab(),
      ArrowUp: () => this.previous('up'),
      ArrowDown: () => this.next('down'),
      a: () => this.next('a'),
      b: () => this.previous('b'),
      y: () => this.open(),
      x: () => this.fullscreen(),
      ' ': () => this.play(),
      Escape: () => this.expanded.set(false),
      Enter: () => this.open(),
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  private moveTab(step: number): void {
    const tabs = this.tabs();
    if (tabs.length > 1) {
      this.tabChange.emit(tabs[(this.tabIndex() + step + tabs.length) % tabs.length].value);
    }
  }

  private flash(button: string): void {
    this.pressed.set(button);
    setTimeout(() => {
      if (this.pressed() === button) {
        this.pressed.set(null);
      }
    }, 160);
  }
}
