import type { BenefitOffer } from '@/features/allBenefitsPage/apis/benefitConditions.mjs';

/** A carrier table can give each membership threshold its own minimum spend and cap. */
export function getGradeThresholdRows(offer: BenefitOffer) {
  const rows = new Map<string, { grade: string; reward: string }>();
  const rates = (offer.facts ?? []).filter((fact) => fact.type === 'DISCOUNT_RATE');
  for (const fact of rates) {
    const match = /^(VVIP|VIP|다이아몬드|우수)\s*(등급|이상)\s*[:：]?\s*(\d[\s\S]*)$/u.exec((fact.sourceText ?? '').trim());
    if (!match || !/원\s*이상\s*(?:결제|구매)/u.test(match[3])) return [];
    const grade = match[2] === '이상' ? match[1] + ' 이상' : match[1];
    const reward = match[3];
    // The short listing and the detailed table may repeat the same rule.
    // Only collapse a shorter literal when the other differs solely by its cap.
    const withoutCap = reward.replace(/[,，]\s*최대\s*[\d,.]+\s*(?:천|만)?\s*원\s*할인(?=\s*\))/u, '');
    const key = grade + ':' + withoutCap.replace(/\s+/gu, '');
    const prior = rows.get(key);
    if (prior && prior.reward !== reward && /최대/u.test(prior.reward) && /최대/u.test(reward)) return [];
    if (!prior || reward.includes('최대')) rows.set(key, { grade, reward });
  }
  return new Set([...rows.values()].map((row) => row.grade)).size > 1 ? [...rows.values()] : [];
}
