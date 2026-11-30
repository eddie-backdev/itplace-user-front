import type { Metadata } from 'next';
import Link from 'next/link';
import { TbMapPin } from 'react-icons/tb';
import JsonLd from '@/components/JsonLd';
import { storeRegions } from '@/data/storeRegions';
import { createPageMetadata, SITE_ORIGIN } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: '지역별 멤버십 제휴 매장 찾기 | 잇플레이스',
  description: '역 중심 검색 반경 안의 통신사 멤버십 제휴 매장과 주소, 지도 위치를 확인하세요.',
  path: '/places',
});

export default function PlacesIndexPage() {
  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1280px] px-7 py-10 max-md:px-4 max-md:py-7">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold text-accentStrong">지역별 매장</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink max-md:text-2xl">
          어느 지역에서 찾으세요?
        </h1>
        <p className="mt-3 leading-7 text-warmMuted">
          지역을 선택하면 기준 역 주변의 제휴 매장과 주소를 볼 수 있어요. 매장 상세에서 위치를
          확인하거나 해당 지역 지도를 열 수 있습니다.
        </p>
      </header>

      <section aria-labelledby="places-region-heading" className="mt-9">
        <h2 id="places-region-heading" className="text-lg font-semibold text-ink">
          검색 지역
        </h2>
        <ul className="mt-3 grid max-w-4xl gap-3 sm:grid-cols-2">
          {storeRegions.map((region) => (
            <li key={region.slug}>
              <Link
                href={`/places/${region.slug}`}
                className="group flex min-h-24 items-center gap-4 rounded-xl border border-warmBorder bg-warmSurface px-5 py-4 text-ink transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brandSoft text-accentStrong">
                  <TbMapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold group-hover:text-accentStrong">
                    {region.name} 주변 매장
                  </span>
                  <span className="mt-1 block text-sm font-normal text-warmMuted">
                    기준 역에서 반경 {(region.radiusMeters / 1000).toFixed(1)}km 검색
                  </span>
                </span>
                <span aria-hidden="true" className="text-xl text-warmMuted">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-warmMuted">
          검색 반경은 행정구역 경계와 다를 수 있습니다. 결과는 등록된 매장 좌표를 기준으로 찾으며,
          운영 여부와 혜택 적용은 매장 및 통신사 공식 안내에서 확인해 주세요.
        </p>
      </section>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: '지역별 매장',
              item: `${SITE_ORIGIN}/places`,
            },
          ],
        }}
      />
    </section>
  );
}
