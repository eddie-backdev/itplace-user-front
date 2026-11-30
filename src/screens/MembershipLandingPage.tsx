import Image from 'next/image';
import Link from 'next/link';
import { TbArrowRight, TbExternalLink } from 'react-icons/tb';
import InfoPageShell from '@/components/InfoPageShell';
import {
  CARRIER_PAGE_CONFIGS,
  MEMBERSHIP_INDEX_PAGE,
  type CarrierPageConfig,
} from '@/config/membershipPages';
import type { MembershipGradeOption } from '@/utils/membership';

type Props = { carrier?: CarrierPageConfig; grades?: MembershipGradeOption[] };

export default function MembershipLandingPage({ carrier, grades = [] }: Props) {
  const sourceCarriers = carrier ? [carrier] : CARRIER_PAGE_CONFIGS;
  const benefitsHref = carrier ? `/benefits?carrier=${carrier.code}` : '/benefits';
  return (
    <InfoPageShell
      title={carrier ? `${carrier.name} 멤버십 혜택` : MEMBERSHIP_INDEX_PAGE.heading}
      description={carrier?.summary ?? MEMBERSHIP_INDEX_PAGE.description}
      relatedLinks={[
        { label: '혜택 이용 가이드', to: '/guide' },
        { label: '지역별 매장', to: '/places' },
      ]}
    >
      <nav aria-label="통신사 멤버십 선택" className="grid grid-cols-3 gap-2 sm:gap-3">
        {CARRIER_PAGE_CONFIGS.map((item) => (
          <Link
            key={item.slug}
            href={`/membership/${item.slug}`}
            aria-current={carrier?.code === item.code ? 'page' : undefined}
            aria-label={`${item.name} 멤버십 안내`}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-warmBorder px-1 py-4 text-ink hover:border-accent focus-visible:outline-accent aria-[current=page]:border-accent aria-[current=page]:bg-brandSoft sm:flex-row sm:justify-start sm:gap-3 sm:px-4"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white">
              <Image
                width={26}
                height={26}
                className="h-[26px] w-[26px] object-contain"
                src={`/images/carriers/${item.code.toLowerCase()}.svg`}
                alt=""
              />
            </span>
            <span className="text-sm font-semibold sm:text-base">{item.serviceName}</span>
          </Link>
        ))}
      </nav>

      {carrier && (
        <section className="border-b border-warmBorder pb-6" aria-labelledby="membership-grades">
          <h2 id="membership-grades" className="text-xl font-semibold text-ink">
            {grades.length ? '내 등급으로 혜택 찾기' : '제휴처 혜택 찾기'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-grey06">
            {grades.length
              ? '등급을 고르면 해당 조건이 적용된 제휴처 목록이 열립니다.'
              : '혜택 목록에서 제휴처를 선택해 적용 등급과 이용 조건을 확인하세요.'}
          </p>
          {grades.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {grades.map(({ code, label }) => (
                <li key={code}>
                  <Link
                    href={`${benefitsHref}&grade=${encodeURIComponent(code)}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-warmBorder px-4 font-semibold text-ink hover:border-accent hover:text-accentStrong focus-visible:outline-accent"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={benefitsHref}
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accentStrong hover:underline focus-visible:outline-accent"
          >
            {carrier.name} 전체 혜택 <TbArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      )}

      <section aria-labelledby="membership-sources-heading">
        <h2 id="membership-sources-heading" className="text-xl font-semibold text-ink">
          통신사 공식 안내
        </h2>
        <p className="mt-2 text-sm leading-6 text-grey06">
          제휴처가 정해졌다면 공식 안내에서 이용 기간과 제외 조건을 확인하세요.
        </p>
        <ul className="mt-4 divide-y divide-warmBorder border-y border-warmBorder">
          {sourceCarriers.map((item) => (
            <li key={item.code} className="grid py-3 sm:grid-cols-[8rem_1fr] sm:gap-x-5">
              <h3 className="self-start pt-2 text-sm font-semibold text-ink">{item.serviceName}</h3>
              <div>
                <ul className="flex flex-wrap gap-x-5">
                  {[
                    { label: item.sourceLabel, url: item.sourceUrl },
                    ...(item.additionalSources ?? []),
                  ].map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accentStrong hover:underline focus-visible:outline-accent"
                      >
                        {source.label}
                        <TbExternalLink aria-hidden="true" size={15} />
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mb-1 text-xs text-warmMuted">
                  공식 링크 확인일 <time dateTime={item.checkedAt}>{item.checkedAt}</time>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {!carrier && (
        <Link
          href={benefitsHref}
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-accentStrong hover:underline focus-visible:outline-accent"
        >
          통신 3사 전체 혜택 보기 <TbArrowRight size={16} aria-hidden="true" />
        </Link>
      )}
    </InfoPageShell>
  );
}
