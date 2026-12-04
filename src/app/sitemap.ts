import { unstable_cache } from 'next/cache';
import type { MetadataRoute } from 'next';
import partnerCatalog from '@/data/partner-catalog.json';
import { SITE_ORIGIN } from '@/lib/metadata';
import { getPublicPartnerBenefits } from '@/server/userApi';
import { getNearbyStorePreviewBatch } from '@/server/storeApi';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import { getStorePath } from '@/utils/storeSeo';
import { storeRegions } from '@/data/storeRegions';

export const dynamic = 'force-dynamic';

const staticPaths = [
  '/',
  '/map',
  '/places',
  '/benefits',
  '/membership',
  '/membership/skt',
  '/membership/kt',
  '/membership/lguplus',
  '/about',
  '/guide',
  '/faq',
  '/contact',
  '/download',
  '/terms',
  '/privacy',
  '/account-deletion',
];

const apiOrigin = process.env.USER_API_BASE_URL || process.env.NEXT_PUBLIC_APP_BASE_URL || '';
const getCachedSitemapPartners = unstable_cache(
  async () => {
    const partners = new Map<number, { partnerId: number; partnerName: string }>();
    const pageSize = 200;
    let page = 0;
    let totalPages = 1;

    while (page < totalPages && page < 100) {
      const partnerData = await getPublicPartnerBenefits({ page, size: pageSize });
      if (!partnerData) throw new Error('Sitemap partner catalog unavailable');
      if (!Number.isSafeInteger(partnerData.totalPages) || partnerData.totalPages < 0
        || (page > 0 && partnerData.totalPages !== totalPages)) {
        throw new Error('Sitemap partner catalog invalid');
      }
      if (partnerData.totalPages === 0 && partnerData.content.length > 0) {
        throw new Error('Sitemap partner catalog inconsistent');
      }
      totalPages = partnerData.totalPages;
      partnerData.content.forEach(({ partnerId, partnerName }) => partners.set(partnerId, { partnerId, partnerName }));
      page += 1;
    }

    if (page < totalPages) throw new Error('Sitemap partner catalog incomplete');
    return [...partners.values()];
  },
  ['itplace-sitemap-partners-v1', apiOrigin],
  { revalidate: 3600 }
);

const getCachedRegionalStores = unstable_cache(
  async (latitude: number, longitude: number, radiusMeters: number) => {
    const result = await getNearbyStorePreviewBatch(latitude, longitude, radiusMeters);
    if (result.status !== 'success') throw new Error('Sitemap regional store catalog unavailable');

    const stores = new Map<number, { storeId: number; storeName: string }>();
    result.data.stores.slice(0, 20).forEach((store) => {
      const address = store.roadAddress?.trim() || store.address?.trim();
      if (!Number.isSafeInteger(store.storeId) || store.storeId <= 0 || !store.storeName.trim()
        || !Number.isFinite(store.latitude) || Math.abs(store.latitude) > 90
        || !Number.isFinite(store.longitude) || Math.abs(store.longitude) > 180 || !address) return;
      stores.set(store.storeId, { storeId: store.storeId, storeName: store.storeName.trim() });
    });
    return [...stores.values()];
  },
  ['itplace-sitemap-stores-v1', apiOrigin],
  { revalidate: 3600 }
);

const absoluteUrl = (path: string) => new URL(path, SITE_ORIGIN).toString();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [livePartners, regionalStores] = await Promise.all([
    getCachedSitemapPartners().catch(() => null),
    Promise.all(storeRegions.map((region) =>
      getCachedRegionalStores(region.latitude, region.longitude, region.radiusMeters).catch(() => [])
    )),
  ]);
  const partners = livePartners ?? partnerCatalog.partners.map(({ partnerId, partnerName }) => ({ partnerId, partnerName }));
  const stores = new Map<number, { storeId: number; storeName: string }>();
  regionalStores.flat().forEach((store) => stores.set(store.storeId, store));

  return [
    ...staticPaths.map((path) => ({
      url: absoluteUrl(path),
      ...(path === '/' ? { priority: 1 } : {}),
    })),
    ...storeRegions.map((region) => ({ url: absoluteUrl(`/places/${region.slug}`) })),
    ...partners.map((partner) => ({
      url: absoluteUrl(getPartnerBenefitPath(partner.partnerId, partner.partnerName)),
    })),
    ...[...stores.values()].map((store) => ({ url: absoluteUrl(getStorePath(store.storeId, store.storeName)) })),
  ];
}
