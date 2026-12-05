'use client';

import { useReferenceData } from '@/components/ReferenceDataProvider';
import {
  getBenefitOffers,
  type BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { formatOfferFact } from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import {
  getCarrierBenefitDisplayName,
  isOfferInGrade,
  type CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import type { CarrierCode } from '@/utils/membership';
import { getPartnerOfferRows } from './partnerOfferRows';
import styles from './PartnerBenefitPresentation.module.css';

type Props = {
  benefits: CarrierBenefitDetail[];
  carrier: CarrierCode;
  grade: string | null;
  selectedBenefitId: number;
  onSelect: (id: number) => void;
};

function frequencyForOffer(offer: BenefitOffer) {
  const values = new Set(
    (offer.facts ?? [])
      .filter((fact) => fact.type === 'USAGE_LIMIT' && fact.value != null)
      .map((fact) => formatOfferFact(fact).replace(/([\d,]+)회\/일$/, '1일 $1회'))
  );
  return values.size === 1 ? [...values][0] : '';
}

export function PartnerBenefitSummary({
  benefits,
  carrier,
  grade,
  selectedBenefitId,
  onSelect,
}: Props) {
  const { data } = useReferenceData();
  const cards = benefits.map((benefit) => ({
    benefit,
    rows: getPartnerOfferRows(benefit, carrier, grade, data),
  }));
  const allRows = cards.flatMap(({ rows }) => rows);
  const commonBasis =
    allRows[0]?.basis && allRows.every((row) => row.basis === allRows[0].basis)
      ? allRows[0].basis
      : '';
  const limits = benefits.flatMap((benefit) =>
    getBenefitOffers(benefit.conditions)
      .filter((offer) => !grade || isOfferInGrade(offer, carrier, grade, data))
      .filter((offer) =>
        offer.facts?.some((fact) =>
          ['DISCOUNT_AMOUNT', 'DISCOUNT_RATE', 'REWARD_RATE', 'REWARD_POINTS'].includes(fact.type)
        )
      )
      .map(frequencyForOffer)
  );
  const commonLimit = limits[0] && limits.every((value) => value === limits[0]) ? limits[0] : '';
  const membershipTypes = new Set(benefits.map((benefit) => benefit.membershipOptionType));
  const membershipNote =
    membershipTypes.has('DISCOUNT') && membershipTypes.has('POINT_ACCRUAL')
      ? '가입한 멤버십 유형에 따라 적용'
      : '';
  const footnote = [membershipNote, commonLimit].filter(Boolean).join(' · ');
  const selectable = cards.length > 1;
  return (
    <section className={styles.summary} aria-label="통신사 혜택 요약">
      {commonBasis && <p className={styles.basis}>{commonBasis}</p>}
      {cards.map(({ benefit, rows }) => {
        const selected = benefit.benefitId === selectedBenefitId;
        const content = (
          <span className={styles.offerList}>
            {rows.map((row) => {
              const hero = allRows.length === 1 && row.kind !== 'other' && !row.campaign;
              const note = [
                commonBasis ? '' : row.basis,
                ...row.note.split(' · ').filter((text) => text !== '모바일카드/플라스틱카드'),
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <span
                  key={row.key}
                  className={[
                    styles.offerLine,
                    hero && styles.heroOffer,
                    row.kind === 'other' && styles.otherOffer,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className={styles.offerLabel}>{row.label}</span>
                  <strong>
                    {row.value}
                    {row.verb && <small> {row.verb}</small>}
                  </strong>
                  {note && <span className={styles.gradeScope}>{note}</span>}
                </span>
              );
            })}
          </span>
        );
        return (
          <article
            key={benefit.benefitId}
            id={'benefit-' + benefit.benefitId}
            className={[
              styles.summaryCard,
              selectable && styles.selectable,
              selectable && selected && styles.selected,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {selectable ? (
              <button
                className={styles.selectTarget}
                type="button"
                aria-label={getCarrierBenefitDisplayName(benefit)}
                aria-pressed={selected}
                onClick={() => onSelect(benefit.benefitId)}
              >
                {content}
              </button>
            ) : (
              <div className={styles.selectTarget}>{content}</div>
            )}
          </article>
        );
      })}
      {footnote && <p className={styles.summaryFootnote}>{footnote}</p>}
    </section>
  );
}
