import type {
  BenefitFact,
  BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { getBenefitOffers } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { cardContextForFact } from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import {
  getApplicableTierBenefits,
  isOfferInGrade,
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  type CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import { getMembershipGradeLabel, type CarrierCode } from '@/utils/membership';
import type { ReferenceData } from '@/utils/referenceData';

export type PartnerOfferRow = {
  key: string;
  label: string;
  value: string;
  verb: string;
  basis: string;
  note: string;
  kind: 'discount' | 'points' | 'other';
  campaign: boolean;
};

const rewards: Record<string, { unit: string; verb: string; kind: 'discount' | 'points' }> = {
  DISCOUNT_AMOUNT: { unit: '원', verb: '할인', kind: 'discount' },
  DISCOUNT_RATE: { unit: '%', verb: '할인', kind: 'discount' },
  REWARD_POINTS: { unit: 'P', verb: '적립', kind: 'points' },
  REWARD_RATE: { unit: '%', verb: '적립', kind: 'points' },
};

export { isOfferInGrade };

function getOfferPeriod(offer: BenefitOffer) {
  return offer.availability
    ?.flatMap((value) => value.split('\n'))
    .find((line) => /\d{4}[.\-/]\d/.test(line));
}

export function isCampaignOffer(offer: BenefitOffer, period = getOfferPeriod(offer)) {
  return Boolean(period) || /쿠폰|이벤트|프로모션|기간 한정/.test(offer.title);
}

function getRewardRow(
  benefit: CarrierBenefitDetail,
  offer: BenefitOffer,
  fact: BenefitFact
): PartnerOfferRow | null {
  const reward = rewards[fact.type];
  if (!reward || fact.value == null || !Number.isFinite(fact.value)) return null;
  const title = (offer.title ?? '').trim();
  const period = getOfferPeriod(offer);
  const campaign = isCampaignOffer(offer, period);
  const option = getMembershipOptionLabel(benefit);
  const baseLabel = /^상시(?:\s|$)/.test(title) ? `기본 ${reward.verb}` : title.split(/\s+—\s+/)[0];
  const label = campaign
    ? title || '기간 혜택'
    : option || baseLabel || getCarrierBenefitDisplayName(benefit);
  const qualifier = fact.qualifier === 'MAX' ? '최대 ' : fact.qualifier === 'MIN' ? '최소 ' : '';
  const basis =
    fact.basisAmount && fact.basisUnit === 'KRW'
      ? `결제 ${fact.basisAmount.toLocaleString('ko-KR')}원당`
      : '';
  const notes = [cardContextForFact(fact)];
  const minimum = offer.facts?.find((item) => item.type === 'MIN_SPEND' && item.unit === 'KRW');
  if (minimum?.value && minimum.value !== fact.basisAmount)
    notes.push(`${minimum.value.toLocaleString('ko-KR')}원 이상 결제 시`);
  if (period) notes.push(period.replace(/^[\s▶•*-]*(?:기간\s*[:：]\s*)?/, '').trim());
  return {
    key: `${offer.key}-${fact.type}-${fact.value}-${fact.basisAmount ?? ''}-${notes.join(' ')}`,
    label,
    value: qualifier + fact.value.toLocaleString('ko-KR') + reward.unit,
    verb: reward.verb,
    kind: reward.kind,
    basis,
    note: notes.filter(Boolean).join(' · '),
    campaign,
  };
}

export function getPartnerOfferRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  grade: string | null,
  referenceData: ReferenceData | null
): PartnerOfferRow[] {
  const option = getMembershipOptionLabel(benefit) || getCarrierBenefitDisplayName(benefit);
  const plain = (value: string): PartnerOfferRow => ({
    key: `benefit-${benefit.benefitId}-overview`,
    label: option,
    value,
    verb: '',
    basis: '',
    note: '',
    kind: 'other',
    campaign: false,
  });
  if (benefit.conditions?.offerResolution === 'UNRESOLVED') return [plain('공식 안내 확인')];
  const offers = getBenefitOffers(benefit.conditions);
  const applicable = grade
    ? offers.filter((offer) => isOfferInGrade(offer, carrier, grade, referenceData))
    : offers;
  const rows = new Map<string, PartnerOfferRow>();
  const gradeRanges = new Map<
    string,
    { row: PartnerOfferRow; amounts: number[]; cardSpecific: boolean }
  >();
  for (const offer of applicable) {
    for (const fact of offer.facts ?? []) {
      const row = getRewardRow(benefit, offer, fact);
      if (!row || fact.value == null) continue;
      if (!grade && offer.gradeCodes.length && fact.qualifier === 'EXACT' && !row.campaign) {
        const card = cardContextForFact(fact);
        const note = row.note
          .split(' · ')
          .filter((text) => text !== card)
          .join(' · ');
        // Compare only like rewards; keep different products, purchase thresholds, and units separate.
        const group = JSON.stringify([row.label, fact.type, row.basis, note, offer.products]);
        const range = gradeRanges.get(group) ?? {
          row: { ...row, note },
          amounts: [],
          cardSpecific: false,
        };
        range.amounts.push(fact.value);
        range.cardSpecific ||= Boolean(card);
        gradeRanges.set(group, range);
      } else {
        if (!grade && offer.gradeCodes.length) {
          row.note = [
            offer.gradeCodes.map((code) => getMembershipGradeLabel(code, referenceData)).join('/'),
            row.note,
          ]
            .filter(Boolean)
            .join(' · ');
        }
        rows.set(row.key, row);
      }
    }
  }
  for (const { row, amounts, cardSpecific } of gradeRanges.values()) {
    const low = Math.min(...amounts);
    const high = Math.max(...amounts);
    const unit = row.value.replace(/^[\d,]+(?:\.\d+)?/, '');
    row.value =
      (low === high ? '' : low.toLocaleString('ko-KR') + '~') + high.toLocaleString('ko-KR') + unit;
    row.note = [cardSpecific ? '등급·카드별' : '대상 등급별', row.note].filter(Boolean).join(' · ');
    rows.set(row.key, row);
  }
  const result = [...rows.values()].sort((a, b) => Number(a.campaign) - Number(b.campaign));
  if (result.length) return result;
  const tiers = getApplicableTierBenefits(benefit.tierBenefits, carrier, grade);
  const contexts = [
    ...new Set(
      tiers
        .filter((tier) => grade || tier.isAll)
        .map((tier) => tier.context.trim())
        .filter(Boolean)
    ),
  ];
  if (contexts.length === 1 && (grade || tiers.every((tier) => tier.isAll)))
    return [plain(contexts[0])];
  if (!grade && (tiers.length || offers.length)) return [plain('등급별 혜택 보기')];
  const titles = applicable.map((offer) => (offer.title ?? '').trim()).filter(Boolean);
  return [plain(titles.length === 1 ? titles[0] : '이용 조건 확인')];
}
