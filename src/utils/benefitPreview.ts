import type { PartnerBenefitItem, PartnerBenefitPreview } from '@/features/allBenefitsPage/apis/allBenefitsApi';
import {
  CARRIER_OPTIONS,
  type CarrierCode,
  getMembershipGradeLabel,
  isGradeApplicableToProfile,
} from './membership';
import type { ReferenceData } from './referenceData';
import { getApplicableTierBenefits } from '../features/allBenefitsPage/apis/tierBenefitResolver.mjs';

const neutralPreview = (carrier: CarrierCode, grade?: string, referenceData?: ReferenceData | null) => ({
  carrier,
  title: '혜택 적용 여부 확인',
  condition: '공식 안내에서 등급과 이용 조건을 확인해 주세요.',
  grades: grade ? getMembershipGradeLabel(grade, referenceData) : '',
  appliesToEveryGrade: false,
  limit: undefined,
  usage: '',
});

const offerAppliesToGrade = (offer: NonNullable<PartnerBenefitPreview['offers']>[number], carrier: CarrierCode, grade?: string, referenceData?: ReferenceData | null) => {
  const grades = offer.gradeCodes ?? [];
  if (grade) return grades.some((benefitGrade) => isGradeApplicableToProfile({
    benefitCarrier: carrier, benefitGrade, userCarrier: carrier, userGrade: grade, referenceData,
  })) || (!grades.length && offer.allGrades === true);
  return grades.length > 0 || offer.allGrades === true;
};

const uniqueText = (values: Array<string | null | undefined>) =>
  [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];

export function getPartnerBenefitPreview(
  partner: Pick<PartnerBenefitItem, 'partnerName' | 'previews'> & Partial<Pick<PartnerBenefitItem, 'partnerId'>>,
  carrier?: CarrierCode,
  grade?: string,
  referenceData?: ReferenceData | null,
) {
  const preview = partner.previews?.find((item) => !carrier || item.carrier === carrier);
  if (!preview) return null;
  const tierBenefits = preview.tierBenefits ?? [];
  const matchingTiers = getApplicableTierBenefits(tierBenefits, preview.carrier, grade);
  const contexts = uniqueText(matchingTiers.map((tier) => tier.context));
  const offers = (preview.offers ?? []).filter((offer) => offerAppliesToGrade(offer, preview.carrier, grade, referenceData));
  const sourceTexts = uniqueText(offers
    .filter((offer) => offer.gradeCodes.length === 1 || (offer.allGrades === true && !offer.gradeCodes.length))
    .map((offer) => offer.sourceText));
  // Summary fields and normalized facts are not carrier wording. Use only the
  // selected tier's literal context or a literal source excerpt from its offer.
  const literalCopy = grade
    ? contexts[0] || (sourceTexts.length === 1 ? sourceTexts[0] : '')
    : contexts.length === 1 ? contexts[0] : sourceTexts.length === 1 ? sourceTexts[0] : '';
  if (grade && tierBenefits.length && matchingTiers.length === 0 && offers.length === 0) {
    return neutralPreview(preview.carrier, grade, referenceData);
  }
  if (preview.offerResolution === 'UNRESOLVED') {
    return neutralPreview(preview.carrier, grade, referenceData);
  }
  const applicableGrades = grade ? [getMembershipGradeLabel(grade, referenceData)] : uniqueText([
    ...matchingTiers.map((tier) => tier.isAll ? '전체 등급' : getMembershipGradeLabel(tier.grade, referenceData)),
    ...offers.flatMap((offer) => offer.gradeCodes.map((code) => getMembershipGradeLabel(code, referenceData))),
    ...(offers.some((offer) => offer.allGrades === true && !offer.gradeCodes.length) ? ['전체 등급'] : []),
  ]);
  if (!grade && literalCopy && !applicableGrades.length) return neutralPreview(preview.carrier, undefined, referenceData);
  return {
    carrier: preview.carrier,
    title: literalCopy || '혜택 조건 확인',
    condition: grade && contexts.length > 1 ? contexts.slice(1).join('\n') : '',
    grades: grade ? getMembershipGradeLabel(grade, referenceData) : applicableGrades.join(' · '),
    appliesToEveryGrade: Boolean(matchingTiers.length && matchingTiers.every((tier) => tier.isAll)),
    limit: undefined,
    usage: '',
  };
}

export function getPartnerBenefitPreviews(
  partner: Pick<PartnerBenefitItem, 'partnerId' | 'partnerName' | 'carriers' | 'previews'>,
  referenceData?: ReferenceData | null,
) {
  return CARRIER_OPTIONS.filter(({ code }) => partner.carriers.includes(code)).map(({ code }) => {
    const preview = getPartnerBenefitPreview(partner, code, undefined, referenceData);
    return preview
      ? { carrier: code, title: preview.title, condition: preview.condition,
          grades: preview.appliesToEveryGrade ? '' : preview.grades }
      : { carrier: code, title: '혜택 조건 확인', condition: '', grades: '' };
  });
}

export function isPreviewSummaryEligible(preview: PartnerBenefitPreview, grade: string, referenceData?: ReferenceData | null) {
  if (preview.offerResolution === 'UNRESOLVED') return true;
  if (getApplicableTierBenefits(preview.tierBenefits ?? [], preview.carrier, grade).length) return true;
  return (preview.offers ?? []).some((offer) => offerAppliesToGrade(offer, preview.carrier, grade, referenceData));
}
