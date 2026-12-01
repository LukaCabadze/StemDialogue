import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

import { LanguageService } from '../../../core/i18n/language.service';
import { ContactDto, SocialLinkDto } from '../../../core/models';
import { ProjectContext } from '../../../core/project/project-context.service';
import { BoardAudio } from './board-audio';

/** Icons the top-right tile cycles through (one is shown at a time). */
const CYCLE_ICONS = ['globe', 'smiley', 'atom', 'flask', 'bulb', 'rocket'] as const;
type CycleIcon = (typeof CYCLE_ICONS)[number];

/** Project Facebook page, used while no Facebook link is set in the admin panel. */
const DEFAULT_FACEBOOK = 'https://www.facebook.com/profile.php?id=61594519697509';

/** Used for the map tile while no address is set in the admin panel (the project is run at BTU). */
const FALLBACK_MAP_QUERY = 'Business and Technology University, Tbilisi';

/**
 * Contact page "contact board": a playful device modelled on an analogue sampler. Location, phone,
 * email and social tiles are real links; the screen shows the School2University logo, a clock and
 * status icons; the slider re-colours the screen (and sets the playback speed of recordings);
 * REC / PLAY record the visitor's voice and play it back with effects; SAMPLE and DRUM play sounds;
 * the knob scrubs a radio-tuning hiss; the icon tile shows a new icon on every press; NEWS opens
 * the news page. All sounds are generated in the browser.
 */
@Component({
  selector: 'sd-contact-board',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './contact-board.html',
  styleUrl: './contact-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactBoard {
  private readonly languages = inject(LanguageService);
  private readonly project = inject(ProjectContext);
  protected readonly text = computed(() => this.languages.text().contact.board);

  readonly contact = input.required<ContactDto>();
  readonly socials = input<readonly SocialLinkDto[]>([]);

  private readonly audio = new BoardAudio();

  // ── Links ──────────────────────────────────────────────────────────────
  protected readonly newsPath = computed(() => this.project.path('news'));
  protected readonly joinPath = computed(() => this.project.path('stem-saturdays'));

  protected readonly mapHref = computed(() => {
    const query = this.contact().address?.trim() || FALLBACK_MAP_QUERY;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  });
  protected readonly phoneHref = computed(() => {
    const phone = this.contact().phone;
    return phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : null;
  });
  protected readonly mailHref = computed(() => {
    const email = this.contact().email;
    return email ? `mailto:${email}` : null;
  });
  protected readonly whatsappHref = computed(() => {
    const digits = this.contact().phone?.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : null;
  });
  protected readonly linkedinHref = computed(() => this.social('LinkedIn'));
  protected readonly facebookHref = computed(() => this.social('Facebook') ?? DEFAULT_FACEBOOK);

  // ── Screen ─────────────────────────────────────────────────────────────
  /** 0–100. 0 = black screen, otherwise the hue wheel; 50 is the cyan of the logo artwork. */
  protected readonly hue = signal(50);
  protected readonly screenColor = computed(() => {
    const value = this.hue();
    return value === 0 ? '#000000' : `hsl(${Math.round((value / 100) * 360)}, 100%, 50%)`;
  });
  protected readonly clock = signal(formatClock(new Date()));
  protected readonly muted = signal(false);

  // ── Controls ───────────────────────────────────────────────────────────
  protected readonly icon = signal<CycleIcon>('globe');
  protected readonly recording = signal(false);
  protected readonly hasRecording = signal(false);
  protected readonly micDenied = signal(false);
  protected readonly dialAngle = signal(0);
  private dragging = false;
  private previousPointerAngle = 0;
  private keyTuneTimer: ReturnType<typeof setTimeout> | undefined;

  /** Speaker grille: dots inside a circle on a 7×7 grid. */
  protected readonly speakerDots = (() => {
    const dots: { x: number; y: number }[] = [];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        if ((row - 3) ** 2 + (col - 3) ** 2 <= 10) {
          dots.push({ x: col, y: row });
        }
      }
    }
    return dots;
  })();

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const timer = setInterval(() => this.clock.set(formatClock(new Date())), 1000);
      destroyRef.onDestroy(() => {
        clearInterval(timer);
        clearTimeout(this.keyTuneTimer);
        this.audio.dispose();
      });
    });
    this.audio.setSpeed(this.hue());
  }

  protected onSlider(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.hue.set(value);
    this.audio.setSpeed(value);
  }

  protected toggleMute(): void {
    this.muted.set(this.audio.toggleMute());
  }

  protected nextIcon(): void {
    const others = CYCLE_ICONS.filter((name) => name !== this.icon());
    this.icon.set(others[Math.floor(Math.random() * others.length)]);
  }

  protected sample(): void {
    this.audio.randomSample();
  }

  protected drum(): void {
    this.audio.nextDrum();
  }

  protected async rec(): Promise<void> {
    if (this.recording()) {
      this.audio.stopRecording();
      this.recording.set(false);
      // decodeAudioData finishes a moment after the recorder stops.
      setTimeout(() => this.hasRecording.set(this.audio.hasRecording), 400);
      return;
    }
    const started = await this.audio.startRecording();
    this.micDenied.set(!started);
    this.recording.set(started);
  }

  protected play(): void {
    this.audio.playRecording();
  }

  // ── Dial (mouse, touch and pen) ───────────────────────────────────────
  protected dialDown(event: PointerEvent): void {
    const dial = event.currentTarget as HTMLElement;
    dial.setPointerCapture(event.pointerId);
    this.dragging = true;
    this.previousPointerAngle = pointerAngle(dial, event);
    this.audio.startTuning(this.dialAngle());
  }

  protected dialMove(event: PointerEvent): void {
    if (!this.dragging) {
      return;
    }
    const angle = pointerAngle(event.currentTarget as HTMLElement, event);
    let delta = angle - this.previousPointerAngle;
    if (delta > 180) {
      delta -= 360;
    }
    if (delta < -180) {
      delta += 360;
    }
    this.previousPointerAngle = angle;
    this.dialAngle.update((value) => value + delta);
    this.audio.tune(this.dialAngle());
  }

  protected dialUp(): void {
    this.dragging = false;
    this.audio.stopTuning();
  }

  protected dialKey(event: KeyboardEvent): void {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 15 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -15 : 0;
    if (!step) {
      return;
    }
    event.preventDefault();
    this.dialAngle.update((value) => value + step);
    this.audio.startTuning(this.dialAngle());
    this.audio.tune(this.dialAngle());
    clearTimeout(this.keyTuneTimer);
    this.keyTuneTimer = setTimeout(() => this.audio.stopTuning(), 350);
  }

  protected dialValue(): number {
    return Math.round(((((this.dialAngle() % 360) + 360) % 360) / 360) * 100);
  }

  private social(platform: SocialLinkDto['platform']): string | null {
    return this.socials().find((link) => link.platform === platform)?.url ?? null;
  }
}

function pointerAngle(element: HTMLElement, event: PointerEvent): number {
  const rect = element.getBoundingClientRect();
  return (Math.atan2(event.clientY - (rect.top + rect.height / 2), event.clientX - (rect.left + rect.width / 2)) * 180) / Math.PI;
}

/** `01.12.26 03:16 PM`, like the original board. */
function formatClock(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = date.getHours() % 12 || 12;
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${String(date.getFullYear()).slice(-2)} ${pad(hours)}:${pad(date.getMinutes())} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}
