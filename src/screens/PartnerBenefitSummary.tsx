'use client';

import { Fragment } from 'react';
import { TbCheck } from 'react-icons/tb';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import {
  getBenefitOffers,
  type BenefitOffer,
} from '@/features/allBenefitsPage/apis/benefitConditions.mjs';
import { formatOfferFact } from '@/features/allBenefitsPage/apis/benefitFactFormatting.mjs';
import {
  getCarrierBenefitDisplayName,
  getMembershipOptionLabel,
  type CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import { getCarrierLabel, type CarrierCode } from '@/utils/membership';
import {
  getPartnerOfferRows,
  matchPartnerRewardRows,
  type PartnerOfferRow,
} from './partnerOfferRows';
import styles from './PartnerBenefitPresentation.module.css';

type Props = {
  partnerName: string;
  benefits: CarrierBenefitDetail[];
  carrier: CarrierCode;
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

function rowNote(row: PartnerOfferRow, commonBasis: string) {
  return [commonBasis === row.basis ? '' : row.basis, row.note].filter(Boolean).join(' · ');
}

function RewardValue({ row }: { row: PartnerOfferRow }) {
  return (
    <>
      {row.value}
      {row.verb && <small> {row.verb}</small>}
    </>
  );
}

function ConditionText({ value }: { value: string }) {
  return value.split('/').map((part, index) => (
    <Fragment key={`${index}-${part}`}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {part}
    </Fragment>
  ));
}

export function PartnerBenefitSummary({
  partnerName,
  benefits,
  carrier,
  selectedBenefitId,
  onSelect,
}: Props) {
  const { data } = useReferenceData();
  const genericBenefitName = (partnerName + getCarrierLabel(carrier) + '멤버십').replace(/\s/g, '');
  const cards = benefits.map((benefit) => ({
    benefit,
    rows: getPartnerOfferRows(benefit, carrier, data),
  }));
  const allRows = cards.flatMap(({ rows }) => rows);
  const commonBasis =
    allRows[0]?.basis && allRows.every((row) => row.basis === allRows[0].basis)
      ? allRows[0].basis
      : '';
  const limits = benefits.flatMap((benefit) =>
    getBenefitOffers(benefit.conditions)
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
  const discountCards = cards.filter(({ benefit }) => benefit.membershipOptionType === 'DISCOUNT');
  const pointCards = cards.filter(
    ({ benefit }) => benefit.membershipOptionType === 'POINT_ACCRUAL'
  );
  const rewardPairs =
    cards.length === 2 && discountCards.length === 1 && pointCards.length === 1
      ? matchPartnerRewardRows(discountCards[0].rows, pointCards[0].rows)
      : null;
  const selectable = cards.length > 1;

  return (
    <section className={styles.summary} aria-labelledby="partner-benefit-summary-title">
      <header className={styles.summaryHeading}>
        <h2 id="partner-benefit-summary-title">{getCarrierLabel(carrier)} 혜택</h2>
        {commonBasis && <p className={styles.basis}>{commonBasis}</p>}
      </header>
      {rewardPairs ? (
        <table className={styles.rewardTable}>
          <caption className={styles.visuallyHidden}>
            {getCarrierLabel(carrier)} 등급별 할인 및 적립 비교
          </caption>
          <thead>
            <tr>
              <th scope="col">대상</th>
              {[
                { card: discountCards[0], label: '할인형' },
                { card: pointCards[0], label: '적립형' },
              ].map(({ card, label }) => {
                const selected = card.benefit.benefitId === selectedBenefitId;
                return (
                  <th
                    key={card.benefit.benefitId}
                    id={`benefit-${card.benefit.benefitId}`}
                    scope="col"
                    className={selected ? styles.selectedColumn : undefined}
                  >
                    <button
                      className={styles.columnSelect}
                      type="button"
                      aria-label={`${getCarrierBenefitDisplayName(card.benefit)} 선택`}
                      aria-pressed={selected}
                      onClick={() => onSelect(card.benefit.benefitId)}
                    >
                      {label}
                      {selected && (
                        <TbCheck
                          className={styles.selectedCheck}
                          size={15}
                          strokeWidth={2.2}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rewardPairs.map(({ discount, points }) => (
              <tr key={discount.key}>
                <th scope="row">
                  <span className={styles.gradeList}>{discount.grades.join(' · ')}</span>
                  {rowNote(discount, commonBasis) && (
                    <small className={styles.rowCondition}>
                      <ConditionText value={rowNote(discount, commonBasis)} />
                    </small>
                  )}
                </th>
                {[discount, points].map((row) => (
                  <td key={row.key}>
                    <strong className={styles.tableValue}>{row.value}</strong>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className={styles.offerGroups}>
          {cards.map(({ benefit, rows }) => {
            const selected = benefit.benefitId === selectedBenefitId;
            const groups = new Map<
              string,
              {
                key: string;
                label: string;
                basis: string;
                rows: PartnerOfferRow[];
              }
            >();
            for (const row of rows) {
              const key = JSON.stringify([row.label, row.basis, row.kind, row.campaign]);
              const group = groups.get(key) ?? {
                key,
                label: row.label,
                basis: row.basis,
                rows: [],
              };
              group.rows.push(row);
              groups.set(key, group);
            }
            const displayName = getCarrierBenefitDisplayName(benefit);
            const genericName = displayName.replace(/\s/g, '') === genericBenefitName;
            const benefitHeading =
              getMembershipOptionLabel(benefit) ?? (genericName && !selectable ? '' : displayName);
            const GroupHeading = benefitHeading && !selectable ? 'h4' : 'h3';
            const content = (
              <>
                {[...groups.values()].map((group) => (
                  <section className={styles.offerGroup} key={group.key}>
                    {group.label !== benefitHeading &&
                      !(genericName && group.label === displayName) && (
                        <GroupHeading className={styles.groupTitle}>{group.label}</GroupHeading>
                      )}
                    {group.basis && group.basis !== commonBasis && (
                      <p className={styles.groupBasis}>{group.basis}</p>
                    )}
                    <div className={styles.offerList}>
                      {group.rows.map((row) => {
                        const note = row.note;
                        return (
                          <div
                            key={row.key}
                            className={[styles.offerLine, row.kind === 'other' && styles.otherOffer]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <span className={styles.offerDescription}>
                              {row.grades.length > 0 && (
                                <span className={styles.offerLabel}>{row.grades.join(' · ')}</span>
                              )}
                              {note && (
                                <small className={styles.gradeScope}>
                                  <ConditionText value={note} />
                                </small>
                              )}
                            </span>
                            <strong className={styles.offerValue}>
                              <RewardValue row={row} />
                            </strong>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </>
            );
            return (
              <article
                key={benefit.benefitId}
                id={`benefit-${benefit.benefitId}`}
                className={styles.summaryCard}
              >
                {selectable ? (
                  <button
                    className={styles.groupSelect}
                    type="button"
                    aria-label={`${getCarrierBenefitDisplayName(benefit)} 선택`}
                    aria-pressed={selected}
                    onClick={() => onSelect(benefit.benefitId)}
                  >
                    {benefitHeading || getMembershipOptionLabel(benefit) || '혜택'}
                    {selected && (
                      <TbCheck
                        className={styles.selectedCheck}
                        size={15}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                ) : benefitHeading ? (
                  <h3 className={styles.groupSelect}>{benefitHeading}</h3>
                ) : null}
                {content}
              </article>
            );
          })}
        </div>
      )}
      {footnote && <p className={styles.summaryFootnote}>{footnote}</p>}
    </section>
  );
}
