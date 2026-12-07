import type { BenefitOffer } from './benefitConditions.mjs';

export function getSktCampaignSourceSummary(
  offer: BenefitOffer,
  context?: { isCampaign?: boolean }
): string | null;
