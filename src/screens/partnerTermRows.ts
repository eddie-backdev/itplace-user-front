import type {
  BenefitFact,
  BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { getBenefitOffers } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import {
  cardContextForFact,
  formatOfferFact,
} from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import type { CarrierBenefitDetail, TierBenefit } from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import type { CarrierCode } from '@/utils/membership';
import type { ReferenceData } from '@/utils/referenceData';
import { getPartnerOfferRows, getPartnerTierRows, isCampaignOffer, isDataDrawOffer, type PartnerOfferRow } from './partnerOfferRows';
import { getMembershipGradeLabel } from '@/utils/membership';

export type PartnerTermRow = { label: string; value: string; scope: string; supplementary?: boolean };

export function omitDuplicateBenefitNotice(rows: PartnerTermRow[], heading: string): PartnerTermRow[] {
  const title = heading.trim();
  return rows.filter((row) => !(row.label === '혜택 안내' && row.value.trim() === title));
}

export function getProgramWindowTermRow(
  conditions: CarrierBenefitDetail['conditions'],
  label: '행사 기간' | '프로그램 안내 기간'
): PartnerTermRow | null {
  const startsAt = Date.parse(conditions?.programWindow?.startsAt ?? '');
  const endsAt = Date.parse(conditions?.programWindow?.endsAt ?? '') - 1;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt < startsAt) return null;

  const dateParts = (timestamp: number) => {
    const parts = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric',
    }).formatToParts(timestamp);
    return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)])) as Record<string, number>;
  };
  const start = dateParts(startsAt);
  const end = dateParts(endsAt);
  const startDate = `${start.year}년 ${start.month}월 ${start.day}일`;
  const endDate = start.year === end.year && start.month === end.month
    ? `${end.day}일`
    : start.year === end.year
      ? `${end.month}월 ${end.day}일`
      : `${end.year}년 ${end.month}월 ${end.day}일`;
  return { label, value: `${startDate}–${endDate}`, scope: '' };
}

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
  if (/^▶?\s*대상\s*[:：]/.test(title)) return '';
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

const getRequirementText = (offer: BenefitOffer, shown: Map<BenefitFact, PartnerOfferRow>) =>
  unique([
    ...relevantFacts(offer, conditionTypes).filter((fact) => !shown.has(fact)).map((fact) =>
      formatOfferFact(fact)
        .replace(/^최소 ([\d,]+원 이상 결제)$/, '$1')
        .replace(/([\d,]+)회\/일(?=\s|$)/, '1일 $1회')
        .replace(/([\d,]+)회\/월(?=\s|$)/, '월 $1회')
        .replace(/([\d,]+)회\/년(?=\s|$)/, '연 $1회')
    ),
    ...cleanLines(offer.limits).filter((line) => /통합\s*월\s*\d+\s*회/.test(line)),
  ]).join(' · ');

const getUsageText = (offer: BenefitOffer) =>
  cleanLines(offer.usage)
    .filter((line) => /제시|쿠폰|키오스크|바코드/i.test(line))
    .sort((left, right) => left.length - right.length)[0] ?? '';

const getOverlapText = (offer: BenefitOffer) =>
  cleanLines(offer.exclusions)
    .filter((line) => /중복|동시 적용|함께 적용/i.test(line))
    .sort((left, right) => left.length - right.length)[0] ?? '';

// Compare only complete clauses. Text carrying a different basis, card, or an
// additional restriction must remain visible even when the offer key matches.
const rewardClause = (value: string) => value.toLowerCase()
  .replace(/\s+/gu, '')
  .replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, '')
  .replace(/^(?:1?천)원당/, '1000원당')
  .replace(/^(?:1?만)원당/, '10000원당')
  .replace(/(\d)(?:포인트|점)(?=적립)/g, '$1p');

const rewardClauses = (text: string) => text.split(/\/(?![^()]*\))/u).map(rewardClause);

function tierRewardIsShown(
  tier: TierBenefit, offers: BenefitOffer[], shown: Map<BenefitFact, PartnerOfferRow>,
  data: ReferenceData | null, requireAllGrades: boolean
) {
  const clauses = rewardClauses(tier.context);
  if (clauses.includes('')) return false;
  return offers.some((offer) => {
    if (tier.offerKey && tier.offerKey !== offer.key) return false;
    const codes = Array.isArray(offer.gradeCodes) ? offer.gradeCodes : [];
    const allGrades = offer.allGrades === true && !codes.length;
    if (!allGrades && (requireAllGrades || !codes.includes(tier.grade))) return false;
    const grades = codes.map((code) => getMembershipGradeLabel(code, data).toLowerCase());
    const covered = new Set<string>();
    for (const fact of offer.facts ?? []) {
      const row = shown.get(fact);
      if (!row) continue;
      const card = cardContextForFact(fact);
      const signature = rewardClause(row.basis.replace(/^결제\s+/, '') + row.value + row.verb + (card ? `(${card})` : ''));
      if (!tier.offerKey) {
        // Older responses have no relation key. Accept a matching source clause
        // only when its optional prefix consists of this offer's grade labels.
        const source = (fact.sourceText ?? '').trim();
        const prefix = /^([^:：\n]+)[:：]/u.exec(source);
        const gradePrefix = prefix && prefix[1].split(/[/,·]/u).every((g) => grades.includes(g.trim().toLowerCase()));
        if (!rewardClauses(gradePrefix ? source.slice(prefix[0].length) : source).includes(signature)) continue;
      }
      covered.add(signature);
    }
    return clauses.every((clause) => covered.has(clause));
  });
}

function rowsForOffer(offer: BenefitOffer, shown: Map<BenefitFact, PartnerOfferRow>): PartnerTermRow[] {
  const rows: PartnerTermRow[] = [];
  const requirements = getRequirementText(offer, shown);
  if (requirements) {
    rows.push({
      label: '이용 기준',
      value: requirements,
      scope: '',
    });
  }
  const monthlyCap = cleanLines(offer.limits).find((line) =>
    /월\s*최대\s*[\d,]+\s*(?:만원|원|P|포인트)/.test(line)
  );
  if (monthlyCap) rows.push({ label: '이용 한도', value: monthlyCap, scope: '' });
  const cards = unique((offer.facts ?? [])
    .filter((fact) => rewardTypes.has(fact.type) && !shown.has(fact))
    .map(cardContextForFact)).join(' · ');
  if (cards) rows.push({ label: '적용 카드', value: cards, scope: '' });
  const usage = getUsageText(offer);
  if (usage) rows.push({ label: '이용 방법', value: usage, scope: '' });
  const overlap = getOverlapText(offer);
  if (overlap) rows.push({ label: '중복 이용', value: overlap, scope: '' });
  const products = unique(cleanLines(offer.products))
    .filter((value) => !/:/.test(value) && !/할인|적립|혜택|원당|포인트/.test(value))
    .join(' · ');
  if (products) rows.push({ label: '적용 상품', value: products, scope: '' });
  const periods = unique(
    cleanLines(offer.availability)
      .filter((line) => line !== overlap)
      .filter((line) => /\d{4}[.\-/]\d|매주|매월|상시|기간|부터|까지/.test(line))
      .map((line) =>
        line.replace(/^기간\s*[:：]\s*/, '').replace(
          /^(?:(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수|BASIC)(?:\s*[\/,]\s*(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수|BASIC))*)\s*:\s*/i,
          ''
        )
      )
  );
  if (periods.length) rows.push({ label: '이용 기간', value: periods.join(' · '), scope: '' });
  if (offer.usageType && offer.usageType !== 'UNKNOWN') {
    const channel =
      offer.usageType === 'BOTH'
        ? '온·오프라인'
        : offer.usageType === 'ONLINE'
          ? '온라인'
          : '오프라인';
    rows.push({ label: '이용 채널', value: channel, scope: '' });
  } else if (offer.channelEvidence?.length) {
    rows.push({
      label: '이용 채널',
      value: unique(cleanLines(offer.channelEvidence)).join(' · '),
      scope: '',
    });
  }
  return rows;
}

export function getPartnerTermRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  data: ReferenceData | null,
  summaryRows = getPartnerOfferRows(benefit, carrier, data),
  offerKeys?: string[]
): PartnerTermRow[] {
  const shown = new Map<BenefitFact, PartnerOfferRow>();
  for (const row of summaryRows) {
    for (const fact of row.sourceFacts) shown.set(fact, row);
  }
  const unresolved = benefit.conditions?.offerResolution === 'UNRESOLVED';
  const selectedOfferKeys = offerKeys?.length ? new Set(offerKeys) : null;
  const offers = unresolved ? [] : getBenefitOffers(benefit.conditions).filter((offer) =>
    !selectedOfferKeys || selectedOfferKeys.has(offer.key)
  );
  const visible = offers.sort((a, b) => Number(isCampaignOffer(a)) - Number(isCampaignOffer(b)));
  const dataDrawOfferKeys = new Set(visible.filter(isDataDrawOffer).map((offer) => offer.key));
  const programs = new Set(
    visible
      .filter((offer) => offer.facts?.some((fact) => rewardTypes.has(fact.type)))
      .map(programLabel)
  );
  const groupedRows = new Map<string, {
    row: PartnerTermRow;
    program: string;
    grades: Set<string>;
  }>();
  for (const offer of visible) {
    const gradeCodes = Array.isArray(offer.gradeCodes) ? offer.gradeCodes : [];
    const title = programs.size > 1 || isCampaignOffer(offer) ? programLabel(offer) : '';
    const grades = gradeCodes.length
      ? gradeCodes.map((code) => getMembershipGradeLabel(code, data))
      : [offer.allGrades ? '전체 등급' : '등급 확인 필요'];
    for (const row of rowsForOffer(offer, shown)) {
      const key = JSON.stringify([title, row.label, row.value]);
      const current = groupedRows.get(key) ?? {
        row, program: title, grades: new Set<string>(),
      };
      grades.forEach((grade) => current.grades.add(grade));
      groupedRows.set(key, current);
    }
  }
  const rows = [...groupedRows.values()].map(({ row, program, grades }) => ({
    ...row,
    scope: [program, ...grades].filter(Boolean).join(' · '),
  }));

  if (unresolved) {
    rows.unshift({
      label: '이용 조건',
      value: '등급 적용 여부와 이용 조건은 제휴사 공식 안내에서 확인해 주세요.',
      scope: '',
    });
  }
  for (const tier of getPartnerTierRows(benefit, carrier, data)) {
    const tierSources = selectedOfferKeys
      ? tier.tiers.filter((source) => source.offerKey
        ? selectedOfferKeys.has(source.offerKey)
        : tierRewardIsShown(source, offers, shown, data, tier.grades.includes('전체 등급') || tier.grades.includes('등급 범위 확인 필요')))
      : tier.tiers;
    if (!tierSources.length) continue;
    if (/\d\s*%\s*할인/u.test(tier.context)
      && tierSources.some((source) => source.offerKey && dataDrawOfferKeys.has(source.offerKey))) continue;
    const repeatedFallback = summaryRows.some((row) => row.kind === 'other'
      && row.value === tier.context && tier.grades.every((grade) => row.grades.includes(grade)));
    const duplicated = repeatedFallback || tierSources.every((source) =>
      tierRewardIsShown(source, offers, shown, data, tier.grades.includes('전체 등급') || tier.grades.includes('등급 범위 확인 필요'))
    );
    rows.push({
      label: '혜택 안내',
      value: tier.context,
      scope: tier.grades.join(' · '),
      supplementary: duplicated,
    });
  }

  const uniqueRows = [...new Map(rows.map((row) => [JSON.stringify([row.label, row.value, row.scope]), row])).values()];

  return uniqueRows;
}
