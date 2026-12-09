import Link from 'next/link';
import { TbBookmark, TbBookmarkFilled } from 'react-icons/tb';
import SafeImage from '@/components/SafeImage';
import type { PartnerBenefitItem } from '@/features/allBenefitsPage/apis/allBenefitsApi';
import { CARRIER_OPTIONS, getMembershipGradeLabel, type CarrierCode } from '@/utils/membership';
import { getPartnerBenefitPreview, getPartnerBenefitPreviews } from '@/utils/benefitPreview';
import { getCarrierLabel } from '@/utils/membership';
import styles from './BenefitExplorerCard.module.css';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { getCategoryLabel } from '@/utils/referenceData';
import { formatSourceCapturedDate } from '../apis/benefitConditions.mjs';

type BenefitExplorerCardProps = {
  partner: PartnerBenefitItem;
  href: string;
  carrier?: CarrierCode;
  grade?: string;
  onPreview?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  isFavorite?: boolean;
  favoriteBusy?: boolean;
  favoritePending?: boolean;
  onToggleFavorite?: (event: React.MouseEvent<HTMLButtonElement>) => void;
};

export default function BenefitExplorerCard({
  partner,
  href,
  carrier,
  grade,
  onPreview,
  isFavorite = false,
  favoriteBusy = false,
  favoritePending = false,
  onToggleFavorite,
}: BenefitExplorerCardProps) {
  const { data: referenceData } = useReferenceData();
  const preview = getPartnerBenefitPreview(partner, carrier, grade, referenceData);
  const summaryPreviews = carrier
    ? preview ? [preview] : []
    : getPartnerBenefitPreviews(partner, referenceData);
  const tierGroups = new Map<string, { carrier: CarrierCode; context: string; grades: Set<string>; all: boolean }>();
  if (!grade) {
    for (const source of (partner.previews ?? []).filter((item) => !carrier || item.carrier === carrier)) {
      for (const tier of source.tierBenefits ?? []) {
        const context = tier.context.trim();
        if (!context) continue;
        const key = `${source.carrier}\u0000${context}`;
        const group = tierGroups.get(key) ?? { carrier: source.carrier, context, grades: new Set<string>(), all: false };
        group.all ||= Boolean(tier.isAll);
        if (!tier.isAll && tier.grade && tier.grade !== '미선택') {
          group.grades.add(getMembershipGradeLabel(tier.grade, referenceData));
        }
        tierGroups.set(key, group);
      }
    }
  }
  const summaryGroup = [...tierGroups.values()][0];
  const tierLabels = summaryGroup
    ? summaryGroup.all ? '전체 등급' : [...summaryGroup.grades].join('·') || '등급 확인 필요'
    : grade && preview?.grades ? preview.grades : summaryPreviews[0]?.grades ?? '';
  const representativeSummary = summaryGroup
    ? `${getCarrierLabel(summaryGroup.carrier)} ${tierLabels} · ${summaryGroup.context}`
    : summaryPreviews[0]
      ? `${getCarrierLabel(summaryPreviews[0].carrier)}${tierLabels ? ` ${tierLabels.replace(/\s*·\s*/gu, '·')}` : ''} · ${summaryPreviews[0].title}`
      : preview?.title ?? '혜택 정보 확인';
  const additionalTierCount = grade
    ? 0
    : Math.max(0, tierGroups.size - 1);
  const sourcePreview = partner.previews?.find((item) => item.carrier === preview?.carrier);
  const supportedCarriers = CARRIER_OPTIONS.filter(({ code }) => partner.carriers.includes(code));
  const categoryLabel = getCategoryLabel(partner.category, referenceData) || '카테고리 미분류';
  const capturedDate = formatSourceCapturedDate(sourcePreview?.sourceCapturedAt);
  const safeSourceUrl = (() => {
    try {
      const url = new URL(sourcePreview?.sourceUrl ?? '');
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch {
      return null;
    }
  })();

  return (
    <article className={styles.card}>
      <Link href={href} prefetch={false} onClick={onPreview} className={styles.detailLink}>
        <span className={styles.brandGroup}>
          <span className={styles.logo} aria-hidden="true">
            <SafeImage
              src={partner.image}
              alt=""
              width={64}
              height={64}
              fallbackLabel={partner.partnerName}
              loading="lazy"
              className={styles.logoImage}
            />
          </span>
          <span className={styles.partnerCopy}>
            <span className={styles.partnerName}>{partner.partnerName}</span>
            <span className={styles.metadata}>
              {supportedCarriers.map(({ code, label }) => (
                <span key={code}>
                  {code === preview?.carrier ? <strong className={styles.previewCarrier}>{label}</strong> : label} ·{' '}
                </span>
              ))}
              <span className={styles.category}>{categoryLabel}</span>
            </span>
          </span>
        </span>
        <span className={styles.benefitCopy}>
          <span className={styles.headline} title={preview?.title ?? '혜택 정보 확인'}>
            <span className={styles.desktopHeadline}>{preview?.title || '혜택 정보 확인'}</span>
            <span className={styles.mobileHeadline}>{representativeSummary}</span>
          </span>
          <span className={styles.condition}>
            {carrier ? preview?.condition || preview?.grades || '혜택 조건 확인' : ''}
            {additionalTierCount ? <span className={styles.mobileTierMore}>등급별 혜택 {additionalTierCount}가지 더</span> : null}
          </span>
        </span>
        <span className={styles.mobileDetails}>자세히</span>
      </Link>
      <button
        type="button"
        className={styles.favoriteButton}
        onClick={onToggleFavorite}
        disabled={favoriteBusy || !onToggleFavorite}
        aria-label={`${partner.partnerName} ${favoritePending ? '저장 처리 중' : isFavorite ? '저장됨' : '저장하기'}`}
        aria-pressed={isFavorite}
        aria-busy={favoritePending}
      >
        {favoritePending ? (
          <span className={styles.favoriteSpinner} aria-hidden="true">
            …
          </span>
        ) : isFavorite ? (
          <TbBookmarkFilled aria-hidden="true" />
        ) : (
          <TbBookmark aria-hidden="true" />
        )}
        <span className={styles.mobileFavoriteLabel} aria-hidden="true">
          {favoritePending ? '저장 중' : isFavorite ? '저장됨' : '저장하기'}
        </span>
      </button>
      {sourcePreview?.offerResolution === 'PARTIAL' ||
      sourcePreview?.offerResolution === 'UNRESOLVED' ? (
        <details className="px-3 pb-2 text-sm leading-6 text-[var(--itplace-color-text-secondary)]">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">추가 이용 안내</summary>
          <p>상세 원문에 추가 조건이 있어요. 이용 전에 적용 등급과 제한 사항을 확인해 주세요.</p>
          <Link
            href={href}
            prefetch={false}
            onClick={onPreview}
            className="mt-2 inline-flex min-h-11 items-center underline"
          >
            혜택별 상세와 전체 원문 보기
          </Link>
          {safeSourceUrl ? (
            <a href={safeSourceUrl} target="_blank" rel="noreferrer" className="ml-3 underline">
              공식 출처
            </a>
          ) : null}
          {capturedDate ? <p className="mt-2 text-xs">{capturedDate} 확인</p> : null}
        </details>
      ) : null}
    </article>
  );
}
