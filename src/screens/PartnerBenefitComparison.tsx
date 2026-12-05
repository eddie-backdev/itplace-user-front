'use client';

import type { PartnerBenefitDetailResponse } from '@/features/allBenefitsPage/apis/partnerBenefitModel';
import { getCarrierLabel, type CarrierCode } from '@/utils/membership';
import styles from './PartnerBenefitPage.module.css';

export function PartnerBenefitComparison({
  detail,
  selectedCarrier,
  onSelectCarrier,
}: {
  detail: PartnerBenefitDetailResponse | null;
  selectedCarrier: CarrierCode;
  onSelectCarrier: (carrier: CarrierCode) => void;
}) {
  if (!detail?.carrierGroups.length) return null;

  return (
    <section className={styles.comparison} aria-labelledby="benefit-comparison-title">
      <div className={styles.comparisonHeading}>
        <h2 id="benefit-comparison-title">통신사별 혜택</h2>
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
              aria-label={`${getCarrierLabel(group.carrier)} 혜택 보기`}
            >
              <span className={styles.comparisonCarrier}>{getCarrierLabel(group.carrier)}</span>
              <span className={styles.comparisonValue}>
                {isSelected ? '현재 선택' : '혜택 보기'}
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
