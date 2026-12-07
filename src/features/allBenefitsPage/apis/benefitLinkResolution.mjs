export function getCanonicalBenefitOwner({ benefitId, currentPartnerId, loadedBenefitIds, detail }) {
  if (loadedBenefitIds.has(benefitId)) return null;
  if (detail?.benefitId !== benefitId || detail.active !== true) return null;
  if (!Number.isSafeInteger(detail.partnerId) || detail.partnerId === currentPartnerId) return null;
  return detail.partnerId;
}
