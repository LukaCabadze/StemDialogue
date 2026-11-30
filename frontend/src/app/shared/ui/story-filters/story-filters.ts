import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { ChipOption } from '../filter-chips/filter-chips';

/** Chip colours and tilts cycle so the group looks hand-placed. */
const LOOKS = [
  { background: '#ffe14d', tilt: -4, light: false },
  { background: '#0845b5', tilt: 3, light: true },
  { background: '#6fc8ff', tilt: 2, light: false },
  { background: '#ff8fc0', tilt: -3, light: false },
  { background: '#3ecf8e', tilt: -2, light: false },
  { background: '#b49bff', tilt: 4, light: false },
] as const;

/** Side-panel heading with tilted, colourful filter chips (one is selected at a time). */
@Component({
  selector: 'sd-story-filters',
  templateUrl: './story-filters.html',
  styleUrl: './story-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StoryFilters {
  readonly title = input.required<string>();
  readonly options = input.required<readonly ChipOption[]>();
  readonly value = input<string | null>(null);
  readonly valueChange = output<string>();

  protected look(index: number) {
    return LOOKS[index % LOOKS.length];
  }
}
