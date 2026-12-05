'use client';

import {
  getApplicableTierBenefits,
  type CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import {
  formatSourceCapturedDate,
  getBenefitConditionRows,
  getBenefitOffers,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import benefitDisplay from '@/content/benefit-display.json';
import { isOfferInGrade } from './partnerOfferRows';
import { getPartnerTermRows } from './partnerTermRows';
import { getMembershipGradeLabel, type CarrierCode } from '@/utils/membership';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import styles from './PartnerBenefitPresentation.module.css';

type Props = {
  benefit: CarrierBenefitDetail;
  carrier: CarrierCode;
  grade: string | null;
};

function getTierRows(
  benefit: CarrierBenefitDetail,
  carrier: CarrierCode,
  grade: string | null,
  referenceData: ReturnType<typeof useReferenceData>['data']
) {
  const tiers = getApplicableTierBenefits(benefit.tierBenefits ?? [], carrier, grade);
  const grouped = new Map<string, { context: string; grades: Set<string>; all: boolean }>();
  for (const tier of tiers) {
    const context = tier.context.trim();
    if (!context) continue;
    const row = grouped.get(context) ?? { context, grades: new Set<string>(), all: false };
    if (tier.isAll) row.all = true;
    else row.grades.add(getMembershipGradeLabel(tier.grade, referenceData));
    grouped.set(context, row);
  }
  return [...grouped.values()].map((row) => ({
    context: row.context,
    grades: grade ? [] : row.all && !row.grades.size ? ['전체 등급'] : [...row.grades],
  }));
}

export function PartnerBenefitTerms({ benefit, carrier, grade }: Props) {
  const { data } = useReferenceData();
  const safeSourceUrl = [
    benefit.sourceUrl,
    benefit.url,
    benefitDisplay.carrierSources[carrier]?.url,
  ].find((value) => {
    if (!value) return false;
    try {
      return ['http:', 'https:'].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  });
  const termRows = getPartnerTermRows(benefit, carrier, grade, data);

  return (
    <section className={styles.terms} aria-labelledby="partner-benefit-terms-title">
      <header className={styles.termsHeading}>
        <h2 id="partner-benefit-terms-title">이용 조건</h2>
        {safeSourceUrl ? (
          <a href={safeSourceUrl} target="_blank" rel="noreferrer">
            {benefit.sourceUrl || benefit.url
              ? '공식 안내'
              : benefitDisplay.carrierSources[carrier].label}{' '}
            <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </header>
      <dl className={styles.factList}>
        {termRows.map((row, index) => (
          <div className={styles.factRow} key={`${row.label}|${row.value}|${index}`}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PartnerBenefitSource({ benefit, carrier, grade }: Props) {
  const { data } = useReferenceData();
  const scopedOffers = getBenefitOffers(benefit.conditions).filter(
    (offer) => !grade || isOfferInGrade(offer, carrier, grade, data)
  );
  const manual = !grade && benefit.manual?.trim();
  const paragraphs = new Set<string>();
  if (manual) paragraphs.add(manual);
  for (const offer of scopedOffers) {
    const evidence =
      offer.sourceText?.trim() ||
      [
        ...(offer.products ?? []),
        ...(offer.availability ?? []),
        ...(offer.limits ?? []),
        ...(offer.usage ?? []),
        ...(offer.exclusions ?? []),
      ]
        .filter(Boolean)
        .join('\n');
    if (evidence && (!manual || !manual.includes(evidence))) {
      paragraphs.add([offer.title, evidence].filter(Boolean).join('\n'));
    }
  }
  if (!grade && !scopedOffers.length) {
    for (const row of getBenefitConditionRows(benefit.conditions, benefit.benefitLimit)) {
      if (!row.isUnknown) paragraphs.add([row.label, ...row.values].join('\n'));
    }
  }
  for (const tier of getTierRows(benefit, carrier, grade, data)) {
    if (!manual || !manual.includes(tier.context))
      paragraphs.add([...tier.grades, tier.context].join(' · '));
  }
  for (const issue of benefit.conditions?.normalizationIssues ?? []) {
    const evidence = issue.sourceText?.trim();
    if (evidence && (!grade || scopedOffers.some((offer) => offer.sourceText?.includes(evidence))))
      paragraphs.add(evidence);
  }
  if (benefit.conditions?.offerResolution === 'UNRESOLVED')
    paragraphs.add('등급별 적용 여부는 공식 안내에서 확인해 주세요.');
  if (!paragraphs.size) return null;
  const captured = formatSourceCapturedDate(benefit.sourceCapturedAt);
  return (
    <details className={styles.sourceDisclosure}>
      <summary>전체 이용 조건 보기</summary>
      {[...paragraphs].map((text) => (
        <p key={text}>{text}</p>
      ))}
      {captured && <p className={styles.captureDate}>확인 {captured}</p>}
    </details>
  );
}
