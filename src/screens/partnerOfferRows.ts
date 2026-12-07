import type {
  BenefitFact,
  BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { getBenefitOffers } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { cardContextForFact } from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import { getSktCampaignSourceSummary } from '@/features/allBenefitsPage/apis/sktCampaignSourceSummary.mjs';
import {
  getApplicableTierBenefits,
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  normalizeCarrierBenefitDisplayRows,
  type CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import { getMembershipGradeLabel, isGradeApplicableToProfile, type CarrierCode } from '@/utils/membership';
import { getGradeThresholdRows } from './gradeThresholdRows';
import type { ReferenceData } from '@/utils/referenceData';

export type PartnerOfferRow = {
  key: string;
  label: string;
  value: string;
  verb: string;
  basis: string;
  note: string;
  grades: string[];
  sourceFacts: BenefitFact[];
  detailNote: string;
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

function getAnnualUsageRows(offer: BenefitOffer): PartnerOfferRow[] {
  const limits = (offer.facts ?? []).filter((fact) =>
    fact.type === 'USAGE_LIMIT' && fact.unit === 'COUNT' && fact.period === 'YEAR' && fact.value != null
  );
  const source = limits.map((fact) => fact.sourceText?.trim() ?? '').find((text) =>
    /[,，]/.test(text) && limits.every((fact) => new RegExp(`\\b${fact.value}\\s*회`).test(text))
  );
  if (!source) return [];

  const clauses = source.split(/[,，]/).map((clause) => clause.trim());
  return limits.flatMap((fact) => {
    if (fact.value == null) return [];
    const factValue = fact.value;
    const clause = clauses.find((candidate) => new RegExp(`\\b${factValue}\\s*회`).test(candidate));
    if (!clause) return [];
    const label = clause
      .replace(/\s*연간?\s*(?:최대\s*)?\d[\d,]*\s*회.*$/u, '')
      .replace(/\s*\d[\d,]*\s*회.*$/u, '')
      .replace(/^[※▶•*-]+\s*/u, '')
      .trim();
    if (!label || !/예매|관람|무료|1\s*[+＋]\s*1/u.test(label)) return [];
    const displayLabel = /1\s*[+＋]\s*1/u.test(label) ? '1+1 예매' : label;
    return [{
      key: `${offer.key}-usage-${fact.value}-${fact.period}`,
      label: displayLabel,
      value: `연 ${factValue.toLocaleString('ko-KR')}회`,
      verb: '',
      basis: '',
      note: '',
      grades: [],
      sourceFacts: [fact],
      detailNote: '',
      kind: 'other',
      campaign: false,
    }];
  });
}

function getOfferSourceText(offer: BenefitOffer) {
  return [...new Set([offer.sourceText, ...(offer.facts ?? []).map((fact) => fact.sourceText)]
    .filter((text): text is string => Boolean(text?.trim())))]
    .join('\n');
}

export function isDataDrawOffer(offer: BenefitOffer) {
  const source = getOfferSourceText(offer);
  return /\b\d[\d,.]*\s*(?:MB|GB)\b/iu.test(source) && /응모|추첨|당첨/u.test(source);
}

function sourceLineMatchesOfferGrades(offer: BenefitOffer, line: string) {
  const codes = (offer.gradeCodes ?? []).map((code) => code.toUpperCase().replace(/^(?:SKT|KT|LGU)_/u, ''));
  if (!codes.length) {
    const prefix = /^([^:：]{1,32})[:：]/u.exec(line)?.[1] ?? '';
    return offer.allGrades === true || /(?:VVIP|VIP|GOLD|SILVER|WHITE|GENERAL|우수|일반)/iu.test(prefix);
  }
  const hasVipGrade = codes.some((code) => code === 'VIP' || code === 'VVIP');
  if (!hasVipGrade && /(?:VVIP\s*\/\s*VIP|VIP\s*(?:고객님|전용|최초)|VVIP\s*최초)/iu.test(line)) return false;
  if (/(?:장애인|국가유공자)/u.test(line)) return false;
  const prefix = /^([^:：]{1,32})[:：]/u.exec(line)?.[1];
  if (!prefix || !/(?:VIP|GOLD|SILVER|WHITE|GENERAL|VVIP|우수|일반)/iu.test(prefix)) return true;
  const labels = prefix.toUpperCase().match(/VVIP|VIP|GOLD|SILVER|WHITE|GENERAL|우수|일반/giu) ?? [];
  const aliases = new Set(codes.map((code) => code === 'GENERAL' ? '일반' : code === 'BASIC' ? '우수' : code));
  return labels.some((label) => aliases.has(label.toUpperCase()));
}

function getSourceSummaryLines(offer: BenefitOffer) {
  return getOfferSourceText(offer)
    .split('\n')
    .map((line) => line.replace(/^[※▶•*-]+\s*/u, '').trim())
    .filter((line) => line && line.length <= 140)
    .filter((line) => !/^\[.*\]$|^(?:대상|혜택안내|이용횟수|이용안내|유의사항|연락처)\s*[:：]?$/u.test(line))
    .filter((line) => !/^(?:이용\s*방법|사용\s*방법|고객센터|대표\s*문의|중복\s*적용)\b/u.test(line))
    .filter((line) => sourceLineMatchesOfferGrades(offer, line))
    .filter((line) => /할인|적립|쿠폰|무료|예매|혜택|응모|추첨|포인트\s*사용|사이즈업|무제한\s*감상/u.test(line));
}

function getSourceSummaryLine(offer: BenefitOffer) {
  const lines = getSourceSummaryLines(offer);
  const sourceText = getOfferSourceText(offer);
  const dataDraw = lines.find((line) => /\d[\d,.]*\s*(?:MB|GB)/iu.test(line) && /응모|추첨|당첨/u.test(line));
  if (dataDraw) return dataDraw;
  const gradeLine = lines.find((line) => {
    const prefix = /^([^:：]{1,32})[:：]/u.exec(line)?.[1] ?? '';
    return /(?:VIP|GOLD|SILVER|WHITE|GENERAL|VVIP|전등급|전\s*등급|우수|일반)/iu.test(prefix);
  });
  if (gradeLine) return gradeLine;
  const tieredReward = lines.find((line) =>
    /\d[\d,.]*\s*%/.test(line) && /(?:짝수|홀수|상반기|하반기|월별|매월|월\s*\d+|\d+월)/u.test(line)
  );
  if (tieredReward) return tieredReward;
  const sourceCondition = lines.find((line) =>
    /(?:무료|1\s*[+＋]1)[^\n]{0,30}(?:또는|택\s*1)|(?:또는|택\s*1)[^\n]{0,30}(?:무료|1\s*[+＋]1)|(?:(?:첫|최초)\s*)?(?:\d+\s*)?(?:달|개월)\s*무료/u.test(line)
  );
  if (sourceCondition) return sourceCondition;
  const factLine = (offer.facts ?? []).map((fact) => fact.sourceText?.trim()).find((text) =>
    text && sourceText.includes(text) && lines.includes(text.replace(/^[※▶•*-]+\s*/u, '').trim())
  );
  if (factLine) return factLine.replace(/^[※▶•*-]+\s*/u, '').trim();
  return lines.find((line) => /(?:무료|1\s*[+＋]1)[^\n]{0,30}(?:또는|택\s*1)|(?:또는|택\s*1)[^\n]{0,30}(?:무료|1\s*[+＋]1)|(?:첫|최초)\s*(?:\d+\s*)?(?:달|개월)\s*무료/u.test(line))
    ?? lines.find((line) => /\d[\d,.]*\s*(?:원|%|P|회|MB|GB)|무료|1\s*[+＋]\s*1|응모|추첨|포인트\s*사용|사이즈업|무제한\s*감상/iu.test(line))
    ?? '';
}

function hasIncompleteSourceReward(offer: BenefitOffer, source: string) {
  const facts = offer.facts ?? [];
  const sourceRewards = [
    ...[...source.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*%/gu)].map(([, value]) => ({ value, type: 'RATE' })),
    ...[...source.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(?:P|점|포인트)\s*(?:적립|사용)/giu)].map(([, value]) => ({ value, type: 'POINTS' })),
    ...[...source.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*원(?!당|\s*(?:이상|미만|초과|이하|이내|결제|구매|주문))(?=[^,;\n]{0,12}할인)/gu)].map(([, value]) => ({ value, type: 'AMOUNT' })),
  ];
  const unmatched = sourceRewards.some(({ value: rawValue, type }) => {
    const value = Number(rawValue.replaceAll(',', ''));
    return !facts.some((fact) => {
      if (fact.value !== value) return false;
      if (type === 'RATE') return fact.type === 'DISCOUNT_RATE' || fact.type === 'REWARD_RATE';
      if (type === 'POINTS') return fact.type === 'REWARD_POINTS';
      return fact.type === 'DISCOUNT_AMOUNT';
    });
  });
  const firstMonthFree = /첫\s*달\s*무료|첫\s*월\s*무료|1\s*개월\s*무료/u.test(source)
    && !facts.some((fact) => fact.type === 'DISCOUNT_AMOUNT' && fact.value === 0);
  const freeAlternative = /(?:무료|1\s*[+＋]\s*1)[^\n]{0,30}(?:또는|택\s*1)|(?:또는|택\s*1)[^\n]{0,30}(?:무료|1\s*[+＋]\s*1)/u.test(source);
  return unmatched || firstMonthFree || freeAlternative;
}

function sourceSummaryLabel(offer: BenefitOffer, fallback: string) {
  const title = (offer.title ?? '')
    .replace(/^\[|\]$/gu, '')
    .replace(/^▶?\s*대상\s*[:：]\s*/u, '')
    .replace(/^(?:할인형|적립형)\s+[—–]\s+/u, '')
    .replace(/\s+[—–]\s+(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수)(?:\s*\/\s*(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수))*$/iu, '')
    .trim();
  return !title || /^(?:할인형|적립형|혜택(?: 내용)?|기타|상시|상시혜택|(?:KT\s*)?멤버십\s*전등급|(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수)(?:\s*\/\s*(?:VVIP|VIP|GOLD|SILVER|WHITE|일반|우수))*)$/iu.test(title)
    ? fallback
    : title;
}

function getSourceProductLabel(offer: BenefitOffer) {
  const text = getOfferSourceText(offer);
  const product = /^\s*[-•*]?\s*(?:상품|제품)\s*[:：]\s*(.+)$/mu.exec(text)?.[1]?.trim();
  const definition = /^\s*[-•*]?\s*([^\n<>]+?)\s*이란\?/mu.exec(text)?.[1]?.trim();
  return product || definition || '';
}

function getSourceRewardContext(offer: BenefitOffer, fact: BenefitFact) {
  const lines = getOfferSourceText(offer).split('\n').map((line) => line.replace(/^[※▶•*-]+\s*/u, '').trim());
  const rewardFacts = (offer.facts ?? []).filter((item) => rewards[item.type] && item.value != null);
  const basePrice = rewardFacts.length === 1
    ? lines.find((line) => /기본요금|곡\s*당/u.test(line) && /원|무제한/u.test(line))
    : '';
  if (basePrice) return basePrice;
  const source = fact.sourceText?.replace(/^[※▶•*-]+\s*/u, '').trim() ?? '';
  if (!source) return '';
  const amount = Number(fact.value).toLocaleString('ko-KR');
  const unit = fact.type === 'DISCOUNT_RATE' || fact.type === 'REWARD_RATE' ? '%'
    : fact.type === 'REWARD_POINTS' ? '(?:P|점|포인트)'
      : fact.type === 'DISCOUNT_AMOUNT' ? '원' : '';
  const reward = unit ? new RegExp(`${amount.replaceAll(',', '[,，]?')}\\s*${unit}\\s*(?:할인|적립)?`, 'u') : null;
  const context = source.replace(/^(?:할인율|혜택)\s*[:：]\s*/u, '')
    .replace(reward ?? /$^/u, '')
    .replace(/[()（）,，·\s]+$/u, '')
    .trim();
  const cardContext = cardContextForFact(fact);
  if (fact.basisAmount != null && context.includes(fact.basisAmount.toLocaleString('ko-KR'))) return '';
  if (cardContext && context.includes(cardContext)) return '';
  return context;
}

function sourceSummaryRow(
  offer: BenefitOffer,
  label: string,
  value: string,
  referenceData: ReferenceData | null
): PartnerOfferRow {
  const grades = offerGradeLabels(offer, referenceData);
  return {
    key: `${offer.key}-source-summary`,
    label: sourceSummaryLabel(offer, label),
    value: value.replace(/^[※▶•*-]+\s*/u, '')
      .replace(/^(?:혜택|전등급|전체\s*등급|VIP|VVIP|GOLD|SILVER|WHITE|일반|우수)(?:\s*\/\s*(?:VIP|VVIP|GOLD|SILVER|WHITE|일반|우수))*\s*[:：]\s*/iu, '')
      .replace(/^(?:혜택|이용횟수)\s*[:：]\s*/u, '')
      .trim(),
    verb: '',
    basis: '',
    note: grades.join(' · '),
    grades,
    sourceFacts: [],
    detailNote: '',
    kind: 'other',
    campaign: false,
  };
}

function mergeSourceRows(rows: PartnerOfferRow[]) {
  const grouped = new Map<string, { row: PartnerOfferRow; grades: Set<string> }>();
  for (const row of rows) {
    const key = JSON.stringify([row.label, row.value]);
    const group = grouped.get(key) ?? { row, grades: new Set<string>() };
    row.grades.forEach((grade) => group.grades.add(grade));
    grouped.set(key, group);
  }
  return [...grouped.values()].map(({ row, grades }) => ({
    ...row,
    key: JSON.stringify([row.key, row.value, [...grades]]),
    grades: [...grades],
    note: [...grades].join(' · '),
  }));
}

function getSourceFallbackRows(offers: BenefitOffer[], label: string, referenceData: ReferenceData | null): PartnerOfferRow[] {
  return mergeSourceRows(offers.flatMap((offer) => {
    const value = getSourceSummaryLine(offer);
    return value ? [sourceSummaryRow(offer, label, value, referenceData)] : [];
  }));
}

export function isCampaignOffer(offer: BenefitOffer, period = getOfferPeriod(offer)) {
  return Boolean(period) || /쿠폰|이벤트|프로모션|기간 한정/.test(offer.title);
}

export function getPartnerTierRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  referenceData: ReferenceData | null,
  offerKeys?: string[]
) {
  const selectedOfferKeys = offerKeys?.length ? new Set(offerKeys) : null;
  const tiers = getApplicableTierBenefits(benefit.tierBenefits ?? [], carrier, null)
    .filter((tier) => !selectedOfferKeys || (tier.offerKey && selectedOfferKeys.has(tier.offerKey)));
  const contextCount = new Set(tiers.map((tier) => tier.context.trim()).filter(Boolean)).size;
  const grouped = new Map<string, { grades: Set<string>; allCount: number; tiers: typeof tiers }>();
  for (const tier of tiers) {
    const context = tier.context?.trim() ?? '';
    if (!context) continue;
    const row = grouped.get(context) ?? { grades: new Set<string>(), allCount: 0, tiers: [] };
    row.tiers.push(tier);
    if (tier.isAll) row.allCount += 1;
    row.grades.add(getMembershipGradeLabel(tier.grade, referenceData));
    grouped.set(context, row);
  }
  return [...grouped].map(([context, row]) => ({
    context,
    tiers: row.tiers,
    grades:
      row.allCount === 0 || row.tiers.length > 1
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
  const targetTitle = /^▶?\s*대상\s*[:：]/u.test(title);
  const productLabel = targetTitle ? getSourceProductLabel(offer) : '';
  const baseLabel = /^상시(?:\s|$)|^▶?\s*대상\s*[:：]/.test(title)
    ? productLabel || `기본 ${reward.verb}`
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
  notes.push(getSourceRewardContext(offer, fact));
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
    grades: [],
    sourceFacts: [fact],
    detailNote: notes.filter(Boolean).join(' · '),
    campaign,
  };
}

function isCouponEligibilityFact(fact: BenefitFact) {
  const source = fact.sourceText ?? '';
  return fact.type === 'DISCOUNT_AMOUNT'
    && /쿠폰(?:은|만|을)?[^\n]{0,40}(?:결제\s*이력|구매\s*이력|이용\s*실적|신규\s*회원)[^\n]{0,24}(?:없는|없고|만|대상|사용\s*가능)/u.test(source);
}

export function getPartnerOfferRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  referenceData: ReferenceData | null,
  offerKeys?: string[],
  selectedGrade?: string
): PartnerOfferRow[] {
  const option = getMembershipOptionLabel(benefit) || getCarrierBenefitDisplayName(benefit);
  const plain = (value: string): PartnerOfferRow => ({
    key: `benefit-${benefit.benefitId}-overview`,
    label: option,
    value,
    verb: '',
    basis: '',
    note: '',
    grades: [],
    sourceFacts: [],
    detailNote: '',
    kind: 'other',
    campaign: false,
  });
  const displayRows = normalizeCarrierBenefitDisplayRows(benefit.displayRows);
  if (displayRows != null) {
    const selectedKeys = offerKeys?.length ? new Set(offerKeys) : null;
    return displayRows.flatMap((row, index) => {
      if (selectedKeys && !selectedKeys.has(row.offerKey)) return [];
      const matchingGrades = row.gradeCodes.filter((code) =>
        !selectedGrade || isGradeApplicableToProfile({
          benefitCarrier: carrier,
          benefitGrade: code,
          userCarrier: carrier,
          userGrade: selectedGrade,
          referenceData,
        })
      );
      if (row.gradeCodes.length ? !matchingGrades.length : !row.allGrades) return [];
      const grades = matchingGrades.map((code) => getMembershipGradeLabel(code, referenceData));
      if (!row.gradeCodes.length && row.allGrades) grades.push('전체 등급');
      return [{
        key: `display-${row.offerKey}-${index}`,
        label: option,
        value: row.text,
        verb: '',
        basis: '',
        note: grades.join(' · '),
        grades,
        sourceFacts: [],
        detailNote: '',
        kind: 'other',
        campaign: false,
      }];
    });
  }
  if (benefit.conditions?.offerResolution === 'UNRESOLVED') return [plain('공식 안내 확인')];
  const selectedOfferKeys = offerKeys?.length ? new Set(offerKeys) : null;
  const applicable = getBenefitOffers(benefit.conditions).filter((offer) =>
    !selectedOfferKeys || selectedOfferKeys.has(offer.key)
  );
  const rows = new Map<string, { row: PartnerOfferRow; scopes: Set<string>; order: number }>();
  const sourceRowOrder = new Map(applicable.map((offer, index) => [`${offer.key}-source-summary`, index]));
  const sourceRows: PartnerOfferRow[] = [];
  for (const [offerIndex, offer] of applicable.entries()) {
    const thresholds = carrier === 'LGU' ? getGradeThresholdRows(offer) : [];
    if (thresholds.length) {
      for (const { grade, reward } of thresholds) {
        const row = sourceSummaryRow(offer, option, reward, referenceData);
        sourceRows.push({ ...row, grades: [grade], note: grade });
      }
      continue;
    }
    const facts = offer.facts ?? [];
    const isSktCampaign = Boolean(benefit.conditions?.programWindow || benefit.sourceOptionLabel === 'PICK');
    const campaignSummary = carrier === 'SKT' && isSktCampaign
      ? getSktCampaignSourceSummary(offer, { isCampaign: true })
      : null;
    const source = campaignSummary ?? getSourceSummaryLine(offer);
    const dataLottery = facts.some((fact) => fact.type === 'DISCOUNT_RATE') && isDataDrawOffer(offer);
    if (source && (campaignSummary || dataLottery || hasIncompleteSourceReward(offer, source))) {
      sourceRows.push(sourceSummaryRow(offer, option, source, referenceData));
      continue;
    }
    const discountRates = facts.filter((fact) => fact.type === 'DISCOUNT_RATE' && fact.value != null);
    const maxDiscounts = facts.filter((fact) =>
      fact.type === 'DISCOUNT_AMOUNT' && fact.qualifier === 'MAX' && fact.value != null
    );
    const pairedCaps = new Map<BenefitFact, BenefitFact>();
    if (discountRates.length === 1 && maxDiscounts.length === 1) {
      pairedCaps.set(discountRates[0], maxDiscounts[0]);
    }
    const pairedCapFacts = new Set(pairedCaps.values());
    for (const fact of facts) {
      if (pairedCapFacts.has(fact) || isCouponEligibilityFact(fact)) continue;
      const row = getRewardRow(benefit, offer, fact);
      if (!row || fact.value == null) continue;
      const pairedCap = pairedCaps.get(fact);
      if (pairedCap) {
        const capText = `최대 ${pairedCap.value?.toLocaleString('ko-KR')}원 할인`;
        row.detailNote = [row.detailNote, capText].filter(Boolean).join(' · ');
        row.note = [row.note, capText].filter(Boolean).join(' · ');
        row.sourceFacts.push(pairedCap);
      }
      const scope = offerGradeLabels(offer, referenceData);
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
      // Merge only rows whose amount and every material condition are identical.
      const group = JSON.stringify([
        row.label,
        fact.type,
        fact.value,
        fact.unit,
        fact.qualifier,
        otherFacts,
        row.basis,
        row.note,
        offer.products ?? [],
        offer.availability ?? [],
        offer.limits ?? [],
        offer.usage ?? [],
        offer.exclusions ?? [],
        offer.channelEvidence ?? [],
        offer.usageType,
        row.campaign,
      ]);
      const existing = rows.get(group);
      if (existing) {
        scope.forEach((label) => existing.scopes.add(label));
        existing.row.sourceFacts.push(fact);
      } else {
        rows.set(group, { row: { ...row, key: group }, scopes: new Set(scope), order: offerIndex });
      }
    }
    for (const row of getAnnualUsageRows(offer)) {
      const scope = offerGradeLabels(offer, referenceData);
      const key = JSON.stringify([offer.key, row.key]);
      rows.set(key, { row: { ...row, key }, scopes: new Set(scope), order: offerIndex });
    }
  }
  const result = [...rows.entries()].map(([key, { row, scopes, order }]) => ({
    row: {
      ...row,
      grades: [...scopes],
      note: [...scopes, row.detailNote].filter(Boolean).join(' · '),
    },
    order,
    key,
  }));
  const sourceOnlyRows = applicable.flatMap((offer) => {
    if (sourceRows.some((row) => row.key === `${offer.key}-source-summary`)) return [];
    const hasRewardFact = (offer.facts ?? []).some((fact) => rewards[fact.type]);
    const source = getSourceSummaryLine(offer);
    if (hasRewardFact || getAnnualUsageRows(offer).length || !source) return [];
    const annualRewards = getSourceSummaryLines(offer).filter((line) =>
      /(?:무료\s*관람|관람\s*1[+＋]1|특별관\s*예매).*연\s*\d+회/u.test(line)
    );
    return (annualRewards.length ? annualRewards : [source])
      .map((line) => sourceSummaryRow(offer, option, line, referenceData));
  });
  const allSourceRows = mergeSourceRows([...sourceRows, ...sourceOnlyRows]);
  const tierRows = getPartnerTierRows(benefit, carrier, referenceData, offerKeys).map(
    ({ context, grades }) => ({
      ...plain(context),
      key: `benefit-${benefit.benefitId}-${context}`,
      grades,
      detailNote: '',
      note: grades.join(' · '),
    })
  );
  // Regular carrier pages supply a complete reward for each membership grade.
  // Their usage notes also contain prices and exceptions that describe different people.
  const isOfficialGradeTable =
    (carrier === 'SKT' && benefit.sourceUrl?.startsWith('https://sktmembership.tworld.co.kr/mps/pc-bff/benefitbrand/detail.do?')) ||
    (carrier === 'LGU' && benefit.sourceUrl?.startsWith('https://www.lguplus.com/uhdc/fo/prdv/mebfjnco/v1/jnco/'));
  // KT scopes individual programmes by offer key, sometimes within a single benefit ID.
  // Use the tier table only when it covers every selected offer.
  const linkedKeys = new Set(benefit.tierBenefits?.map((tier) => tier.offerKey));
  const isKtGradeTable = carrier === 'KT' && benefit.sourceUrl?.startsWith('https://membership.kt.com/discount/partner/') &&
    applicable.length > 0 && applicable.every((offer) => linkedKeys.has(offer.key));
  const isVipPick = carrier === 'SKT' && benefit.sourceUrl?.endsWith('/program/vippick.do');
  const campaignText = allSourceRows.map((row) => row.value).join(' ').replace(/[\s,]/gu, '');
  const incompletePick = isVipPick && tierRows.some(({ value }) =>
    (value.replace(/[\s,]/gu, '').match(/\d+(?:\.\d+)?(?:만|천)?(?:원|%|장|인|회|P)/giu) ?? [])
      .some((amount) => !campaignText.includes(amount))
  );
  if ((isOfficialGradeTable || isKtGradeTable || incompletePick) && tierRows.length &&
      !(carrier === 'LGU' && applicable.some((offer) => getGradeThresholdRows(offer).length))) {
    const officialRows: PartnerOfferRow[] = tierRows.map((row) => {
      const value = row.value.split('\n').filter((line) => !/^[-•]?\s*[^\n]*란\?\s*https?:\/\//u.test(line)).join('\n').replace(/^[-•]\s*혜택\s*[:：]\s*/u, '').trim();
      const simple = /^([\d,.]+(?:원|P|%))\s*(할인|적립)$/u.exec(value);
      return simple ? { ...row, value: simple[1], verb: simple[2],
        kind: simple[2] === '할인' ? 'discount' : 'points' } : { ...row, value };
    });
    if (isKtGradeTable) {
      for (const offer of applicable) {
        // Numbered product sections may share an offer key. A single tier context can
        // contain only the first product, while the source describes both.
        const rewardBlock = offer.sourceText?.split(/(?:^|\n)\s*[-•]?\s*혜택\s*[:：]\s*(?=\n)/u)[1]
          ?.split(/\n\s*(?:\[|※|▶|이용\s*방법)/u)[0];
        if (!rewardBlock || !/^\s*2[.)]\s/mu.test(rewardBlock)) continue;
        for (const line of rewardBlock.split('\n')) {
          const value = line.trim().replace(/^[-•]\s*/u, '');
          if (!/^[-•]/u.test(line.trim()) || !/할인|무료|증정|특가|적립/u.test(value) ||
            officialRows.some((row) => row.value.includes(value))) continue;
          officialRows.push({ ...sourceSummaryRow(offer, option, value, referenceData),
            key: JSON.stringify([offer.key, value]) });
        }
      }
    }
    return officialRows;
  }
  const orderedRows = [
    ...result,
    ...allSourceRows.map((row) => ({ row, order: sourceRowOrder.get(row.key) ?? 0 })),
  ].sort((left, right) => left.order - right.order || Number(left.row.campaign) - Number(right.row.campaign));
  if (orderedRows.length) return orderedRows.map(({ row }) => row);
  if (tierRows.length) return tierRows;
  const fallbackRows = getSourceFallbackRows(applicable, option, referenceData);
  if (fallbackRows.length) return fallbackRows;
  const titles = applicable.map((offer) => (offer.title ?? '').trim()).filter(Boolean);
  return [plain(titles.length === 1 ? titles[0] : '이용 조건 확인')];
}
