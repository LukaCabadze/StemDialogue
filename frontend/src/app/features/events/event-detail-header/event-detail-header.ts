import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EventDetailDto } from '../../../core/models';
import { Pill } from '../../../shared/ui/pill/pill';
import { StatusPill } from '../../../shared/ui/status-pill/status-pill';
import { EventInfoGrid } from '../event-info-grid/event-info-grid';
import { EventRegistrationCard } from '../event-registration-card/event-registration-card';

/** Top band of the event page: badges, title, lead, facts grid and the registration card. */
@Component({
  selector: 'sd-event-detail-header',
  imports: [EventInfoGrid, EventRegistrationCard, Pill, StatusPill],
  templateUrl: './event-detail-header.html',
  styleUrl: './event-detail-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailHeader {
  readonly event = input.required<EventDetailDto>();
}
