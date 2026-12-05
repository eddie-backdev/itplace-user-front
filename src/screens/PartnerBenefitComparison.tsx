'use client';

import type {
  PartnerBenefitDetailResponse,
  CarrierBenefitDetail,
} from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import { getCarrierLabel, getMembershipGradeLabel, type CarrierCode } from '@/utils/membership';
import { getPartnerOfferRows } from './partnerOfferRows';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import styles from './PartnerBenefitPage.module.css';

export function PartnerBenefitComparison({
  detail,
  selectedCarrier,
  selectedGrade,
  selectedBenefit,
  onSelectCarrier,
}: {
  detail: PartnerBenefitDetailResponse | null;
  selectedCarrier: CarrierCode;
  selectedGrade: string | null;
  selectedBenefit: CarrierBenefitDetail;
  onSelectCarrier: (carrier: CarrierCode) => void;
}) {
  const { data } = useReferenceData();
  if (!detail?.carrierGroups.length) return null;

  const baseRows = selectedGrade
    ? getPartnerOfferRows(selectedBenefit, selectedCarrier, selectedGrade, data).filter(
        (row) => !row.campaign
      )
    : [];
  const distinctBaseRows = [
    ...new Map(
      baseRows.map((row) => [`${row.kind}|${row.value}|${row.verb}|${row.basis}`, row])
    ).values(),
  ];
  const selectedValue =
    distinctBaseRows.length === 1
      ? distinctBaseRows[0].kind === 'other'
        ? distinctBaseRows[0].value
        : `${distinctBaseRows[0].value} ${distinctBaseRows[0].verb}`.trim()
      : '등급별 보기';
  const basisValues = [...new Set(distinctBaseRows.map((row) => row.basis).filter(Boolean))];
  const basisLabel = basisValues.length === 1 ? basisValues[0] : '선택한 혜택 기준';
  const comparisonTitle =
    distinctBaseRows.length && distinctBaseRows.every((row) => row.kind === 'discount')
      ? '통신사별 기본 할인'
      : '통신사별 기본 혜택';

  return (
    <section className={styles.comparison} aria-labelledby="benefit-comparison-title">
      <div className={styles.comparisonHeading}>
        <h2 id="benefit-comparison-title">{comparisonTitle}</h2>
        <span>{basisLabel}</span>
      </div>
      <div className={styles.comparisonGroups}>
        {detail.carrierGroups.map((group) => {
          const isSelected = group.carrier === selectedCarrier;
          return (
            <button
              type="button"
              className={`${styles.comparisonRow} ${isSelected ? styles.comparisonRowSelected : ''}`}
              key={group.carrier}
              onClick={() => onSelectCarrier(group.carrier)}
              aria-current={isSelected ? 'true' : undefined}
            >
              <span className={styles.comparisonCarrier}>{getCarrierLabel(group.carrier)}</span>
              {isSelected ? (
                <span className={styles.comparisonGrade}>
                  {selectedGrade ? getMembershipGradeLabel(selectedGrade, data) : '등급 전체'}
                </span>
              ) : (
                <span className={styles.comparisonGrade} aria-hidden="true" />
              )}
              <span className={styles.comparisonValue}>
                {isSelected ? selectedValue : '등급별 보기'}
              </span>
              <span aria-hidden="true" className={styles.comparisonChevron}>
                ›
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default PartnerBenefitComparison;
