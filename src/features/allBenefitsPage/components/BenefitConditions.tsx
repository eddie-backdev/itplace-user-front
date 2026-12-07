import type { BenefitConditions as BenefitConditionsData } from '../apis/benefitConditions.mjs';
import { formatSourceCapturedDate, getBenefitOffers } from '../apis/benefitConditions.mjs';
import { useReferenceData } from '@/components/ReferenceDataProvider';
import { getMembershipGradeLabel, isGradeApplicableToProfile, type CarrierCode } from '@/utils/membership';

type BenefitConditionsProps = {
  conditions?: BenefitConditionsData | null;
  legacyLimit?: string | null;
  sourceUrl?: string | null;
  sourceCapturedAt?: string | null;
  manual?: string | null;
  usageType?: 'ONLINE' | 'OFFLINE' | 'BOTH' | 'UNKNOWN' | null;
  carrier?: CarrierCode;
  grade?: string | null;
  showAllOffers?: boolean;
  className?: string;
  tierConditions?: Array<{ grades: string[]; context: string }>;
  includeTierDetails?: boolean;
  collapsibleConditions?: boolean;
  offerHeadingLevel?: 3 | 4 | 5;
  singleSourceDetails?: boolean;
  hideRawDetails?: boolean;
  supplementaryDetails?: Array<{ label: string; value: string; scope: string }>;
};

const validHttpUrl = (value?: string | null) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

export default function BenefitConditions({
  conditions,
  sourceUrl,
  sourceCapturedAt,
  manual,
  carrier,
  grade,
  showAllOffers = false,
  className,
  tierConditions = [],
  includeTierDetails = true,
  singleSourceDetails = false,
  hideRawDetails = false,
  supplementaryDetails = [],
}: BenefitConditionsProps) {
  const { data: referenceData } = useReferenceData();
  const offers = getBenefitOffers(conditions);
  const scopedOffers = offers.filter((offer) => {
    if (showAllOffers) return true;
    if (!carrier || !grade) return false;
    if (offer.gradeCodes.length) {
      return offer.gradeCodes.some((code) => isGradeApplicableToProfile({
        benefitCarrier: carrier, benefitGrade: code, userCarrier: carrier, userGrade: grade, referenceData,
      }));
    }
    return offer.allGrades === true && !tierConditions.length;
  });
  const sourceSnippets = [...new Map(scopedOffers
    .map((offer) => {
      const text = offer.sourceText?.trim();
      if (!text) return null;
      const grades = offer.gradeCodes.map((code) => getMembershipGradeLabel(code, referenceData));
      if (offer.allGrades === true && !grades.length) grades.push('전체 등급');
      return { text, grades, key: `${text}|${grades.join('|')}`, multiGrade: grades.length > 1 };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .map((item) => [item.key, item])).values()];
  const singleGradeSnippets = sourceSnippets.filter((snippet) => !snippet.multiGrade);
  const multiGradeSnippets = sourceSnippets.filter((snippet) => snippet.multiGrade);
  const tiers = includeTierDetails
    ? tierConditions.filter((tier) => tier.context.trim())
    : [];
  const safeSourceUrl = validHttpUrl(sourceUrl);
  const capturedDate = formatSourceCapturedDate(sourceCapturedAt);
  const rawManual = manual?.trim() ?? '';
  const hasSourceDetails = !hideRawDetails && (sourceSnippets.length > 0 || Boolean(rawManual) || supplementaryDetails.length > 0);

  return (
    <div className={className}>
      {singleSourceDetails ? (
        hasSourceDetails ? (
          <details className="mt-3 rounded-lg border border-[var(--itplace-color-border)] px-3">
            <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium text-[var(--itplace-color-text-secondary)]">
              {supplementaryDetails.some((item) => item.label === '이용 한도·예외')
                ? '이용 한도·예외 및 공식 안내 원문'
                : '제휴사 공식 안내 원문'}
            </summary>
            <div className="space-y-3 pb-3">
              {supplementaryDetails.map((item, index) => (
                <p key={`${item.scope}|${item.label}|${index}`} className="whitespace-pre-line break-words text-sm leading-6 text-[var(--itplace-color-text)]">
                  {item.scope ? <strong className="mr-1">{item.scope} ·</strong> : null}{item.label}: {item.value}
                </p>
              ))}
              {sourceSnippets.map((snippet) => (
                <blockquote key={snippet.key} className="whitespace-pre-line break-words text-sm leading-6 text-[var(--itplace-color-text)]">
                  {snippet.grades.length ? <span className="mb-1 block text-xs text-[var(--itplace-color-text-secondary)]">적용 등급 · {snippet.grades.join(' · ')}</span> : null}
                  {snippet.text}
                </blockquote>
              ))}
              {rawManual ? <p className="whitespace-pre-line break-words text-sm leading-6 text-[var(--itplace-color-text-secondary)]">{rawManual}</p> : null}
            </div>
          </details>
        ) : !tiers.length && !hideRawDetails ? (
          <p className="text-sm leading-6 text-[var(--itplace-color-text-secondary)]">공식 안내 링크에서 혜택과 이용 조건을 확인해 주세요.</p>
        ) : null
      ) : hideRawDetails ? null : (
        <>
      {tiers.length ? (
        <dl className="divide-y divide-[var(--itplace-color-border)] border-y border-[var(--itplace-color-border)]">
          {tiers.map((tier, index) => (
            <div key={`${tier.context}-${index}`} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2.5 text-sm leading-6 max-sm:grid-cols-[5rem_minmax(0,1fr)]">
              <dt className="font-medium text-[var(--itplace-color-text-secondary)]">혜택 안내</dt>
              <dd className="m-0 min-w-0 whitespace-pre-line break-words text-[var(--itplace-color-text)]">
                {tier.context}
                {tier.grades.length ? <span className="mt-1 block text-xs text-[var(--itplace-color-text-secondary)]">적용 등급 · {tier.grades.join(' · ')}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {singleGradeSnippets.length ? (
        <div className="mt-3 space-y-2">
          {singleGradeSnippets.map((snippet) => (
            <blockquote key={snippet.key} className="whitespace-pre-line break-words rounded-lg border border-[var(--itplace-color-border)] px-3 py-2.5 text-sm leading-6 text-[var(--itplace-color-text)]">
              {snippet.grades.length ? <span className="mb-1 block text-xs text-[var(--itplace-color-text-secondary)]">적용 등급 · {snippet.grades.join(' · ')}</span> : null}
              {snippet.text}
            </blockquote>
          ))}
        </div>
      ) : null}
      {multiGradeSnippets.length ? (
        <details className="mt-3 rounded-lg border border-[var(--itplace-color-border)] px-3">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium text-[var(--itplace-color-text-secondary)]">여러 등급이 포함된 공식 안내 원문</summary>
          <div className="space-y-3 pb-3">
            {multiGradeSnippets.map((snippet) => (
              <blockquote key={snippet.key} className="whitespace-pre-line break-words text-sm leading-6 text-[var(--itplace-color-text)]">
                <span className="mb-1 block text-xs text-[var(--itplace-color-text-secondary)]">적용 등급 · {snippet.grades.join(' · ')}</span>
                {snippet.text}
              </blockquote>
            ))}
          </div>
        </details>
      ) : null}
      {!tiers.length && !sourceSnippets.length ? (
        <p className="text-sm leading-6 text-[var(--itplace-color-text-secondary)]">공식 안내 링크에서 혜택과 이용 조건을 확인해 주세요.</p>
      ) : null}
      {rawManual ? (
        <details className="mt-3 rounded-lg border border-[var(--itplace-color-border)] px-3">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium text-[var(--itplace-color-text-secondary)]">
            제휴사 공식 안내 원문 전체 보기
          </summary>
          <p className="whitespace-pre-line break-words pb-3 text-sm leading-6 text-[var(--itplace-color-text-secondary)]">{rawManual}</p>
        </details>
      ) : null}
        </>
      )}
      {safeSourceUrl || capturedDate ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-[var(--itplace-color-text-secondary)]">
          {safeSourceUrl ? <a href={safeSourceUrl} target="_blank" rel="noreferrer" className="underline">공식 안내 원문</a> : null}
          {capturedDate ? <span>{capturedDate} 확인</span> : null}
        </p>
      ) : null}
    </div>
  );
}
