'use client';

import type { CarrierBenefitDetail } from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import {
  formatSourceCapturedDate,
  getBenefitConditionRows,
  getBenefitOffers,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import benefitDisplay from '@/content/benefit-display.json';
import { getPartnerTierRows } from './partnerOfferRows';
import { getPartnerTermRows } from './partnerTermRows';
import { getMembershipGradeLabel, type CarrierCode } from '@/utils/membership';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import styles from './PartnerBenefitPresentation.module.css';

type Props = {
  benefit: CarrierBenefitDetail;
  carrier: CarrierCode;
};

export function PartnerBenefitTerms({ benefit, carrier }: Props) {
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
  const termRows = getPartnerTermRows(benefit, carrier, data);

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

export function PartnerBenefitSource({ benefit, carrier }: Props) {
  const { data } = useReferenceData();
  const scopedOffers = getBenefitOffers(benefit.conditions);
  const manual = benefit.manual?.trim();
  const paragraphs = new Set<string>();
  if (manual) paragraphs.add(manual);
  for (const offer of scopedOffers) {
    const gradeCodes = Array.isArray(offer.gradeCodes) ? offer.gradeCodes : [];
    const grades = gradeCodes.length
      ? [...new Set(gradeCodes.map((code) => getMembershipGradeLabel(code, data)))].join(' · ')
      : offer.allGrades
        ? '전체 등급'
        : '등급 확인 필요';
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
      paragraphs.add(
        [[grades, offer.title].filter(Boolean).join(' · '), evidence].filter(Boolean).join('\n')
      );
    }
  }
  if (!scopedOffers.length) {
    for (const row of getBenefitConditionRows(benefit.conditions, benefit.benefitLimit)) {
      if (!row.isUnknown) paragraphs.add([row.label, ...row.values].join('\n'));
    }
  }
  const tierRows = getPartnerTierRows(benefit, carrier, data);
  for (const tier of tierRows) {
    if (!manual || !manual.includes(tier.context))
      paragraphs.add([...tier.grades, tier.context].join(' · '));
  }
  for (const issue of benefit.conditions?.normalizationIssues ?? []) {
    const evidence = issue.sourceText?.trim();
    if (evidence) paragraphs.add(evidence);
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
