import type {
  BenefitFact,
  BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { getBenefitOffers } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { cardContextForFact } from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import {
  getApplicableTierBenefits,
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
  grades: string[];
  note: string;
  pairingKey: string | null;
  kind: 'discount' | 'points' | 'other';
  campaign: boolean;
};

const rewards: Record<string, { unit: string; verb: string; kind: 'discount' | 'points' }> = {
  DISCOUNT_AMOUNT: { unit: '원', verb: '할인', kind: 'discount' },
  DISCOUNT_RATE: { unit: '%', verb: '할인', kind: 'discount' },
  REWARD_POINTS: { unit: 'P', verb: '적립', kind: 'points' },
  REWARD_RATE: { unit: '%', verb: '적립', kind: 'points' },
};

function offerGradeLabels(offer: BenefitOffer, referenceData: ReferenceData | null) {
  const gradeCodes = Array.isArray(offer.gradeCodes) ? offer.gradeCodes : [];
  if (gradeCodes.length) {
    return [...new Set(gradeCodes.map((code) => getMembershipGradeLabel(code, referenceData)))];
  }
  return [offer.allGrades ? '전체 등급' : '등급 확인 필요'];
}

function getOfferPeriod(offer: BenefitOffer) {
  return offer.availability
    ?.flatMap((value) => value.split('\n'))
    .find((line) => /\d{4}[.\-/]\d/.test(line));
}

export function isCampaignOffer(offer: BenefitOffer, period = getOfferPeriod(offer)) {
  return Boolean(period) || /쿠폰|이벤트|프로모션|기간 한정/.test(offer.title);
}

export function getPartnerTierRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  referenceData: ReferenceData | null
) {
  const tiers = getApplicableTierBenefits(benefit.tierBenefits ?? [], carrier, null);
  const contextCount = new Set(tiers.map((tier) => tier.context?.trim() ?? '').filter(Boolean))
    .size;
  const grouped = new Map<string, { grades: Set<string>; allCount: number; rowCount: number }>();
  for (const tier of tiers) {
    const context = tier.context?.trim() ?? '';
    if (!context) continue;
    const row = grouped.get(context) ?? { grades: new Set<string>(), allCount: 0, rowCount: 0 };
    row.rowCount += 1;
    if (tier.isAll) row.allCount += 1;
    row.grades.add(getMembershipGradeLabel(tier.grade, referenceData));
    grouped.set(context, row);
  }
  return [...grouped].map(([context, row]) => ({
    context,
    grades:
      row.allCount === 0 || row.rowCount > 1
        ? [...row.grades]
        : contextCount > 1
          ? ['등급 범위 확인 필요']
          : ['전체 등급'],
  }));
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
  const baseLabel = /^상시(?:\s|$)|^▶?\s*대상\s*[:：]/.test(title)
    ? `기본 ${reward.verb}`
    : title.split(/\s+—\s+/)[0];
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
    grades: [],
    note: notes.filter(Boolean).join(' · '),
    pairingKey: null,
    campaign,
  };
}

export function getPartnerOfferRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  referenceData: ReferenceData | null
): PartnerOfferRow[] {
  const option = getMembershipOptionLabel(benefit) || getCarrierBenefitDisplayName(benefit);
  const plain = (value: string): PartnerOfferRow => ({
    key: `benefit-${benefit.benefitId}-overview`,
    label: option,
    value,
    verb: '',
    basis: '',
    grades: [],
    note: '',
    pairingKey: null,
    kind: 'other',
    campaign: false,
  });
  if (benefit.conditions?.offerResolution === 'UNRESOLVED') return [plain('공식 안내 확인')];
  const offers = getBenefitOffers(benefit.conditions);
  const applicable = offers;
  const rows = new Map<string, { row: PartnerOfferRow; scopes: Set<string> }>();
  for (const offer of applicable) {
    const otherFacts = (offer.facts ?? [])
      .filter((item) => !rewards[item.type])
      .map(({ type, value, unit, period, basisAmount, basisUnit, qualifier, sharedLimitGroup }) =>
        JSON.stringify([
          type,
          value,
          unit,
          period,
          basisAmount,
          basisUnit,
          qualifier,
          sharedLimitGroup,
        ])
      )
      .sort();
    const pairingKey = JSON.stringify([
      otherFacts,
      [...(offer.products ?? [])].sort(),
      [...(offer.availability ?? [])].sort(),
      [...(offer.limits ?? [])].sort(),
      [...(offer.usage ?? [])].sort(),
      [...(offer.exclusions ?? [])].sort(),
      [...(offer.channelEvidence ?? [])].sort(),
      offer.usageType,
    ]);
    for (const fact of offer.facts ?? []) {
      const row = getRewardRow(benefit, offer, fact);
      if (!row || fact.value == null) continue;
      row.pairingKey = JSON.stringify([
        pairingKey,
        fact.basisAmount,
        fact.basisUnit,
        fact.period,
        fact.sharedLimitGroup,
        fact.qualifier,
      ]);
      const scope = offerGradeLabels(offer, referenceData);
      // Merge only rows whose amount and every material condition are identical.
      const group = JSON.stringify([
        row.label,
        fact.type,
        fact.value,
        fact.unit,
        row.basis,
        row.note,
        row.pairingKey,
        row.campaign,
      ]);
      const existing = rows.get(group);
      if (existing) {
        scope.forEach((label) => existing.scopes.add(label));
      } else {
        rows.set(group, { row: { ...row, key: group }, scopes: new Set(scope) });
      }
    }
  }
  const result = [...rows.values()]
    .map(({ row, scopes }) => ({
      ...row,
      grades: [...scopes],
    }))
    .sort((a, b) => Number(a.campaign) - Number(b.campaign));
  const tierRows = getPartnerTierRows(benefit, carrier, referenceData).map(
    ({ context, grades }) => ({
      ...plain(context),
      key: `benefit-${benefit.benefitId}-${context}`,
      grades,
    })
  );
  if (result.length) return result;
  if (tierRows.length) return tierRows;
  const titles = applicable.map((offer) => (offer.title ?? '').trim()).filter(Boolean);
  return [plain(titles.length === 1 ? titles[0] : '이용 조건 확인')];
}

/** Pair discount and points rows only when every displayed condition maps one-to-one. */
export function matchPartnerRewardRows(
  discounts: PartnerOfferRow[],
  points: PartnerOfferRow[]
): Array<{ discount: PartnerOfferRow; points: PartnerOfferRow }> | null {
  if (!discounts.length || discounts.length !== points.length) return null;
  const conditionsOf = (row: PartnerOfferRow) => {
    const grades = row.grades
      .map((grade) => grade.trim())
      .filter(Boolean)
      .sort();
    if (!grades.length || grades.some((grade) => /확인 필요|범위 확인/.test(grade))) return null;
    if (!row.pairingKey) return null;
    return JSON.stringify([grades, row.basis.trim(), row.note.trim(), row.pairingKey]);
  };
  const discountByCondition = new Map<string, PartnerOfferRow>();
  const pointsByCondition = new Map<string, PartnerOfferRow>();
  for (const [rows, target, kind] of [
    [discounts, discountByCondition, 'discount'],
    [points, pointsByCondition, 'points'],
  ] as const) {
    for (const row of rows) {
      if (row.kind !== kind || row.campaign) return null;
      const key = conditionsOf(row);
      if (!key || target.has(key)) return null;
      target.set(key, row);
    }
  }
  const result: Array<{ discount: PartnerOfferRow; points: PartnerOfferRow }> = [];
  for (const [key, discount] of discountByCondition) {
    const point = pointsByCondition.get(key);
    if (!point) return null;
    result.push({ discount, points: point });
  }
  return result;
}
