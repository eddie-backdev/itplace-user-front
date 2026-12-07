export const getCarrierBenefitDisplayName = (benefit) =>
  benefit.sourceBenefitName?.trim() || benefit.sourceOptionLabel?.trim() || '혜택 조건 확인';

export const getMembershipOptionLabel = (benefit) => {
  if (benefit.membershipOptionType === 'DISCOUNT') return '할인형';
  if (benefit.membershipOptionType === 'POINT_ACCRUAL') return '적립형';
  return null;
};

export const getSourceOptionLabel = (benefit) => {
  const sourceLabel = benefit.sourceOptionLabel?.trim();
  return sourceLabel && sourceLabel !== getMembershipOptionLabel(benefit) ? sourceLabel : null;
};

export const isCampaignBenefitTitleRedundant = (programCode) =>
  programCode === 'SKT_T_DAY' || programCode === 'SKT_VIP_PICK';

const normalizeHeadingText = (value) => value
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]/gu, '');

export const isRedundantMembershipHeading = (title, partnerName, benefitName, carrierNames) => {
  const normalizedTitle = normalizeHeadingText(title);
  if (!normalizedTitle) return false;

  const carrierPrefixes = carrierNames
    .map(normalizeHeadingText)
    .filter(Boolean);
  const suffixes = ['멤버십', '멤버십혜택', 'membership', 'membershipbenefit'];
  const expectedNames = [
    partnerName ? normalizeHeadingText(partnerName) : '',
    benefitName ? normalizeHeadingText(benefitName).replace(/(?:멤버십|membership)(?:혜택|benefit)?$/iu, '') : '',
  ].filter(Boolean);

  return carrierPrefixes.some((carrier) => suffixes.some((suffix) => {
    const genericCarrierHeading = `${carrier}${suffix}`;
    if (!normalizedTitle.endsWith(genericCarrierHeading)) return false;
    const headingName = normalizedTitle.slice(0, -genericCarrierHeading.length);
    return expectedNames.includes(headingName);
  }));
};
