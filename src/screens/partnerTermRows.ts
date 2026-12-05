import type {
  BenefitFact,
  BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { getBenefitOffers } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import {
  cardContextForFact,
  formatOfferFact,
} from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import type { CarrierBenefitDetail } from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import type { CarrierCode } from '@/utils/membership';
import type { ReferenceData } from '@/utils/referenceData';
import { isCampaignOffer, isOfferInGrade } from './partnerOfferRows';

export type PartnerTermRow = { label: string; value: string };

const rewardTypes = new Set(['DISCOUNT_AMOUNT', 'DISCOUNT_RATE', 'REWARD_RATE', 'REWARD_POINTS']);
const conditionTypes = new Set(['MIN_SPEND', 'USAGE_LIMIT', 'SPEND_CAP', 'DISCOUNT_CAP']);

const cleanLines = (values?: string[] | null) =>
  (values ?? [])
    .flatMap((value) => value.split('\n'))
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !/^\[.*\]$/.test(line))
    .map((line) =>
      line
        .replace(/^[▶•*-]+\s*/, '')
        .replace(/^(?:이용방법|이용횟수)\s*[:：]\s*/, '')
        .trim()
    )
    .filter(Boolean);

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

function programLabel(offer: BenefitOffer) {
  const title = (offer.title ?? '').split(/\s+[—–]\s+/)[0].trim();
  if (title === '상시') {
    return offer.facts?.some((fact) => fact.type.startsWith('DISCOUNT_'))
      ? '기본 할인'
      : '기본 혜택';
  }
  return title;
}

const relevantFacts = (offer: BenefitOffer, types: Set<string>): BenefitFact[] => {
  const seen = new Set<string>();
  return (offer.facts ?? []).filter((fact) => {
    if (!types.has(fact.type)) return false;
    const key = `${fact.type}|${fact.value}|${fact.unit}|${fact.period}|${fact.sharedLimitGroup ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const getRequirementText = (offer: BenefitOffer) =>
  unique([
    ...relevantFacts(offer, conditionTypes).map((fact) =>
      formatOfferFact(fact)
        .replace(/^최소 ([\d,]+원 이상 결제)$/, '$1')
        .replace(/([\d,]+)회\/일$/, '1일 $1회')
    ),
    ...cleanLines(offer.limits).filter((line) => /통합\s*월\s*\d+\s*회/.test(line)),
  ]).join(' · ');

const getApplicableCardText = (offer: BenefitOffer) =>
  unique(
    (offer.facts ?? []).filter((fact) => rewardTypes.has(fact.type)).map(cardContextForFact)
  ).join(' · ');

const getUsageText = (offer: BenefitOffer) =>
  cleanLines(offer.usage)
    .filter((line) => /제시|쿠폰|키오스크|바코드/i.test(line))
    .sort((left, right) => left.length - right.length)[0] ?? '';

const getOverlapText = (offer: BenefitOffer) =>
  cleanLines(offer.exclusions)
    .filter((line) => /중복|동시 적용|함께 적용/i.test(line))
    .sort((left, right) => left.length - right.length)[0] ?? '';

function rowsForOffer(offer: BenefitOffer, prefix: string): PartnerTermRow[] {
  const rows: PartnerTermRow[] = [];
  const requirements = getRequirementText(offer);
  if (requirements) {
    rows.push({
      label: prefix ? `${prefix} 이용 기준` : '이용 기준',
      value: requirements,
    });
  }
  const monthlyCap = cleanLines(offer.limits).find((line) =>
    /월\s*최대\s*[\d,]+\s*(?:만원|원|P|포인트)/.test(line)
  );
  if (monthlyCap)
    rows.push({ label: prefix ? prefix + ' 이용 한도' : '이용 한도', value: monthlyCap });
  const cards = getApplicableCardText(offer);
  if (cards) rows.push({ label: prefix ? `${prefix} 적용 카드` : '적용 카드', value: cards });
  const usage = getUsageText(offer);
  if (usage) rows.push({ label: prefix ? `${prefix} 이용 방법` : '이용 방법', value: usage });
  const overlap = getOverlapText(offer);
  if (overlap) rows.push({ label: prefix ? `${prefix} 중복 이용` : '중복 이용', value: overlap });
  return rows;
}

export function getPartnerTermRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  grade: string | null,
  data: ReferenceData | null
): PartnerTermRow[] {
  if (benefit.conditions?.offerResolution === 'UNRESOLVED') {
    return [{ label: '이용 조건', value: '등급별 적용 여부는 공식 안내에서 확인해 주세요.' }];
  }
  const offers = getBenefitOffers(benefit.conditions);
  const visible = offers
    .filter((offer) => isOfferInGrade(offer, carrier, grade, data))
    .sort((a, b) => Number(isCampaignOffer(a)) - Number(isCampaignOffer(b)));
  const programs = new Set(
    visible
      .filter((offer) => offer.facts?.some((fact) => rewardTypes.has(fact.type)))
      .map(programLabel)
  );
  const rows = visible.flatMap((offer) =>
    rowsForOffer(offer, programs.size > 1 || isCampaignOffer(offer) ? programLabel(offer) : '')
  );

  if (!grade && offers.some((offer) => offer.gradeCodes.length > 0)) {
    rows.unshift({
      label: '등급별 혜택',
      value: '멤버십 등급을 선택하면 적용 조건을 확인할 수 있어요.',
    });
  }

  return rows.length
    ? rows
    : [{ label: '이용 조건', value: '적용 조건은 제휴사 공식 안내에서 확인해 주세요.' }];
}
