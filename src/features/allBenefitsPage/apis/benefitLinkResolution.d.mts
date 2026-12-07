export function getCanonicalBenefitOwner(options: {
  benefitId: number;
  currentPartnerId: number;
  loadedBenefitIds: Set<number>;
  detail: { benefitId: number; partnerId: number; active: boolean };
}): number | null;
