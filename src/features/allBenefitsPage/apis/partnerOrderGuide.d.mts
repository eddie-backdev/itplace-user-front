import type { CarrierCode } from '../../../utils/membership';

export function getPartnerOrderGuide(manual?: string | null): string[];
export function getPartnerOrderGuides(carrierGroups?: Array<{ carrier: CarrierCode; benefits?: Array<{ manual?: string | null; sourceUrl?: string | null; url?: string | null }> }>): Array<{ carrier: CarrierCode; steps: string[]; sourceUrl: string | null; scope: string | null }>;
