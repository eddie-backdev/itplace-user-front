import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import { TbMapPin } from 'react-icons/tb';
import { getStoreRegion } from '@/data/storeRegions';
import { createPageMetadata, SITE_ORIGIN } from '@/lib/metadata';
import { getNearbyStorePreviewBatch } from '@/server/storeApi';
import { getPublicReferenceData } from '@/server/userApi';
import { getCategoryLabel } from '@/utils/referenceData';
import { getCarrierLabel, isCarrierCode } from '@/utils/membership';
import { getStorePath } from '@/utils/storeSeo';

type Props = { params: Promise<{ regionSlug: string }> };

const distanceFromRegionKm = (
  region: { latitude: number; longitude: number },
  store: { latitude: number; longitude: number }
) => {
  if (
    ![region.latitude, region.longitude, store.latitude, store.longitude].every(Number.isFinite) ||
    Math.abs(region.latitude) > 90 ||
    Math.abs(store.latitude) > 90 ||
    Math.abs(region.longitude) > 180 ||
    Math.abs(store.longitude) > 180
  )
    return null;
  const radians = Math.PI / 180;
  const latitudeDelta = (store.latitude - region.latitude) * radians;
  const longitudeDelta = (store.longitude - region.longitude) * radians;
  const startLatitude = region.latitude * radians;
  const endLatitude = store.latitude * radians;
  const haversine = Math.min(
    1,
    Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2
  );
  return (2 * 6371 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))).toFixed(1);
};

export const dynamic = 'force-dynamic';

const loadRegion = async (params: Props['params']) => {
  const { regionSlug } = await params;
  const region = getStoreRegion(regionSlug);
  if (!region) notFound();
  const result = await getNearbyStorePreviewBatch(
    region.latitude,
    region.longitude,
    region.radiusMeters
  );
  if (result.status !== 'success')
    throw new Error('지역 매장 정보를 일시적으로 불러오지 못했습니다.');
  return { region, batch: result.data };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { regionSlug } = await params;
  const region = getStoreRegion(regionSlug);
  if (!region) notFound();
  const title = `${region.name} 주변 통신사 멤버십 제휴 매장 | 잇플레이스`;
  const description = `${region.name}을 중심으로 설정된 반경 ${(region.radiusMeters / 1000).toFixed(1)}km에서 통신사 멤버십 제휴 매장을 찾아보세요. 매장 주소와 지도 위치를 확인하고 브랜드별 공식 혜택 안내를 살펴볼 수 있습니다.`;
  return createPageMetadata({ title, description, path: `/places/${region.slug}` });
}

export default async function StoreRegionPage({ params }: Props) {
  const { region, batch } = await loadRegion(params);
  const referenceData = await getPublicReferenceData();
  const partnersById = new Map(batch.partners.map((partner) => [partner.partnerId, partner]));
  const entries = batch.stores.map((store) => {
    const partner = partnersById.get(store.partnerId);
    const carriers = [
      ...new Set((partner?.tierBenefit ?? []).map(({ carrier }) => carrier).filter(isCarrierCode)),
    ];
    return {
      store,
      partner,
      carriers,
      distanceKm: distanceFromRegionKm(region, store),
      href: getStorePath(store.storeId, store.storeName),
    };
  });

  return (
    <section className="mx-auto min-h-[65vh] w-full max-w-[1280px] px-7 py-10 max-md:px-4 max-md:py-7">
      <nav aria-label="현재 위치" className="mb-6 text-sm text-warmMuted">
        <Link
          href="/places"
          className="rounded-sm underline-offset-4 hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          지역별 매장
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        {region.name}
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-accentStrong">지역 검색 결과</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-ink max-md:text-2xl">
            {region.name} 주변 제휴 매장
          </h1>
          <p className="mt-3 leading-7 text-warmMuted">
            {region.name} 기준 역에서 반경 {(region.radiusMeters / 1000).toFixed(1)}km 안의
            매장입니다. 행정구역 경계와 다를 수 있으며, 매장까지 거리는 기준점에서 잰 직선거리이며
            도보 이동 거리가 아닙니다.
          </p>
        </div>
        <Link
          href={`/map?region=${region.slug}`}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-lg bg-accent px-5 font-semibold text-white hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <TbMapPin className="h-5 w-5" aria-hidden="true" />
          {region.name} 지도 열기
        </Link>
      </header>

      <section aria-labelledby="region-stores-heading" className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-warmBorder pb-3">
          <h2 id="region-stores-heading" className="text-xl font-semibold text-ink">
            검색된 매장
          </h2>
          {batch.hasMore ? (
            <p className="text-sm text-warmMuted">
              목록은 최대 20곳까지 표시합니다. 더 많은 결과는 지도에서 확인하세요.
            </p>
          ) : null}
        </div>
        {entries.length ? (
          <ul className="mt-4 grid max-w-5xl gap-3 sm:grid-cols-2">
            {entries.map(({ store, partner, carriers, distanceKm, href }) => (
              <li key={store.storeId}>
                <Link
                  href={href}
                  className="block min-h-32 rounded-xl border border-warmBorder bg-warmSurface p-5 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                >
                  <span className="block font-semibold text-ink">{store.storeName}</span>
                  <span className="mt-1 block text-sm text-warmMuted">
                    {partner?.partnerName || '멤버십 제휴처'}
                    {partner?.category
                      ? ` · ${getCategoryLabel(partner.category, referenceData)}`
                      : ''}
                  </span>
                  {(store.roadAddress || store.address) && (
                    <span className="mt-3 block text-sm leading-6 text-grey06">
                      {store.roadAddress || store.address}
                    </span>
                  )}
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-warmMuted">
                    {distanceKm !== null && (
                      <span>
                        {region.name} 기준 직선거리 약 {distanceKm}km
                      </span>
                    )}
                    {carriers.length > 0 && (
                      <span>혜택 정보: {carriers.map(getCarrierLabel).join(' · ')}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 rounded-xl border border-warmBorder bg-warmSurface px-5 py-6">
            <p className="font-semibold text-ink">이 검색 범위에 표시할 매장이 없습니다.</p>
            <p className="mt-1 text-sm leading-6 text-warmMuted">
              지도를 열어 주변 결과를 살펴보거나 다른 지역을 선택해 보세요.
            </p>
            <Link
              href={`/map?region=${region.slug}`}
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-accentStrong underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {region.name} 지도 열기
            </Link>
          </div>
        )}
        {entries.some(({ carriers }) => carriers.length > 0) && (
          <p className="mt-4 max-w-4xl text-sm leading-6 text-warmMuted">
            표시된 통신사는 제휴처에 등록된 혜택 정보입니다. 개별 매장의 혜택 적용 여부나 이용 가능
            여부를 보장하지 않으므로 방문 전 제휴사 공식 안내를 확인해 주세요.
          </p>
        )}
      </section>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: `${region.name} 주변 멤버십 제휴 매장`,
            itemListElement: entries.map(({ store, href }, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: `${SITE_ORIGIN}${href}`,
              item: {
                '@type': 'Place',
                name: store.storeName,
                address: store.roadAddress || store.address || undefined,
                geo: {
                  '@type': 'GeoCoordinates',
                  latitude: store.latitude,
                  longitude: store.longitude,
                },
              },
            })),
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: '지역별 매장',
                item: `${SITE_ORIGIN}/places`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: `${region.name} 주변 매장`,
                item: `${SITE_ORIGIN}/places/${region.slug}`,
              },
            ],
          },
        ]}
      />
    </section>
  );
}
