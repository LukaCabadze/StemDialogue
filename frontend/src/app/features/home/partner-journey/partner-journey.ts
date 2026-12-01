import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { LanguageService } from '../../../core/i18n/language.service';
import { FundingDto, PartnerDto } from '../../../core/models';
import { displayDomain } from '../../../core/util/external-url';
import { Journey, JourneyStop } from '../../../shared/ui/journey/journey';
import { partnerLogoSrc } from '../../../shared/ui/partner-card/partner-logos';

/**
 * Scroll story for the funder and partner universities: the shared journey line, with each
 * partner's logo, short name and caption popping in when the line reaches it.
 */
@Component({
  selector: 'sd-partner-journey',
  imports: [Journey],
  template: '<sd-journey [stops]="stops()" />',
  styles: ':host { display: block; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PartnerJourney {
  private readonly text = inject(LanguageService).text;

  readonly funding = input.required<FundingDto>();

  protected readonly stops = computed<readonly JourneyStop[]>(() => {
    const funding = this.funding();
    const copy = this.text().partners;
    // The lead university (BTU) opens the journey, then the funder, then the other universities.
    const [lead, ...otherPartners] = funding.partners;
    return [
      ...(lead ? [toStop(lead, copy.universities)] : []),
      ...funding.funders.map((partner) => toStop(partner, copy.funder)),
      ...otherPartners.map((partner) => toStop(partner, copy.universities)),
      ...funding.supporters.map((partner) => toStop(partner, copy.supporters)),
    ];
  });
}

function toStop(partner: PartnerDto, role: string): JourneyStop {
  const href = partner.websiteUrl || null;
  return {
    id: partner.organizationId,
    name: partner.shortName,
    role,
    note: partner.name,
    detail: href ? displayDomain(href) : null,
    href,
    external: true,
    logo: partnerLogoSrc(partner),
    logoAlt: partner.name,
    nodeText: partner.shortName,
  };
}
