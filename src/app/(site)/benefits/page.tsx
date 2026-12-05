import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import { createPageStructuredData } from '@/lib/structuredData';
import AllBenefitsPage from '@/screens/AllBenefitsPage';
import { createPageMetadata, SITE_ORIGIN } from '@/lib/metadata';
import { getPublicPartnerBenefitDetailResult, getPublicPartnerBenefits, getPublicReferenceData } from '@/server/userApi';
import { getPartnerStorePreviews } from '@/server/storeApi';
import { getBenefitMembershipFilter, getCarrierLabel, isCarrierCode } from '@/utils/membership';
import { toCategoryOptions } from '@/utils/referenceData';
import { getBenefitsSeoPolicy } from '@/utils/benefitsSeo.mjs';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import { getStorePath } from '@/utils/storeSeo';
import { getCarrierBenefitDisplayName } from '@/features/allBenefitsPage/apis/allBenefitsApi';
import type { PartnerBenefitDetailResponse } from '@/features/allBenefitsPage/apis/partnerBenefitModel';

const pageMetadata = {
  title: '전체 통신사 멤버십 혜택 | 잇플레이스',
  description:
    'SKT, KT, LG U+ 통신사 멤버십 제휴 혜택을 브랜드, 카테고리, 통신사별로 검색하고 비교하세요.',
};

type BenefitsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const detailForQuery = async (query: Record<string, string | string[] | undefined>) => {
  const values = query.partner;
  if (values === undefined) return null;
  if (Array.isArray(values) && values.length !== 1) notFound();
  const rawId = firstValue(values);
  if (!rawId || !/^\d+$/.test(rawId)) notFound();
  const partnerId = Number(rawId);
  if (!Number.isSafeInteger(partnerId) || partnerId <= 0 || String(partnerId) !== rawId) notFound();

  const result = await getPublicPartnerBenefitDetailResult(partnerId);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable') {
    throw new Error(`제휴처 혜택 정보를 일시적으로 불러오지 못했습니다. (partnerId: ${partnerId})`);
  }
  return result.data;
};

const partnerTitle = (detail: PartnerBenefitDetailResponse) =>
  detail.partnerId === 95
    ? `${detail.partnerName} 통신사 멤버십 혜택·주문 방법 | 잇플레이스`
    : `${detail.partnerName} 통신사 멤버십 혜택 | 잇플레이스`;

const partnerDescription = (detail: PartnerBenefitDetailResponse) => {
  const carrierNames = detail.carrierGroups.map(({ carrier }) => getCarrierLabel(carrier));
  const carrierText = carrierNames.length ? carrierNames.join(', ') : '통신사';
  const base = `${detail.partnerName}에서 이용할 수 있는 ${carrierText} 멤버십 혜택의 등급별 조건, 이용 방법과 제한 사항을 비교하세요.`;
  return detail.partnerId === 95 ? `${base} 주문 전 이용 조건과 통신사 공식 안내를 함께 확인하세요.` : base;
};

const getPartnerRelatedStores = async (partnerId: number) => {
  if (![12, 17].includes(partnerId)) return [];
  const result = await getPartnerStorePreviews(partnerId);
  return result?.status === 'success'
    ? result.data.map((store) => ({
        storeId: store.storeId,
        storeName: store.storeName,
        address: store.roadAddress?.trim() || store.address?.trim() || '',
        href: getStorePath(store.storeId, store.storeName),
      }))
    : [];
};

export async function generateMetadata({ searchParams }: BenefitsPageProps): Promise<Metadata> {
  const query = await searchParams;
  const detail = await detailForQuery(query);
  const { canonicalPath, noIndex } = getBenefitsSeoPolicy(query);
  if (detail) {
    return createPageMetadata({
      title: partnerTitle(detail),
      description: partnerDescription(detail),
      path: canonicalPath,
      image: detail.image ?? undefined,
      noIndex,
    });
  }

  return createPageMetadata({ ...pageMetadata, path: canonicalPath, noIndex });
}

export default async function BenefitsPage({ searchParams }: BenefitsPageProps) {
  const query = await searchParams;
  const [detail, referenceData] = await Promise.all([
    detailForQuery(query),
    getPublicReferenceData(),
  ]);
  if (detail) {
    const [listProps, initialRelatedStores] = await Promise.all([
      getListProps(query, referenceData),
      getPartnerRelatedStores(detail.partnerId),
    ]);
    const description = partnerDescription(detail);
    const path = getPartnerBenefitPath(detail.partnerId);
    const canonicalUrl = `${SITE_ORIGIN}${path}`;
    const structuredBenefits = detail.carrierGroups.flatMap((group) =>
      group.benefits.map((benefit) => ({ benefit, carrier: group.carrier }))
    );
    const structuredData = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `${detail.partnerName} 통신사 멤버십 혜택`,
      description,
      url: canonicalUrl,
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: '전체 멤버십 혜택', item: `${SITE_ORIGIN}/benefits` },
          { '@type': 'ListItem', position: 3, name: detail.partnerName, item: canonicalUrl },
        ],
      },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: structuredBenefits.length,
        itemListElement: structuredBenefits.map(({ benefit, carrier }, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Thing',
            name: `${getCarrierLabel(carrier)} ${getCarrierBenefitDisplayName(benefit)}`,
            url: `${canonicalUrl}#benefit-${benefit.benefitId}`,
          },
        })),
      },
    };

    return (
      <>
        <JsonLd data={structuredData} />
        <AllBenefitsPage
          key={listProps.routeKey}
          initialData={listProps.initialData}
          initialRequestKey={listProps.initialRequestKey}
          initialPartnerDetail={detail}
          initialRelatedStores={initialRelatedStores}
        />
      </>
    );
  }

  const listProps = await getListProps(query, referenceData);
  const { canonicalPath } = getBenefitsSeoPolicy(query);

  return (
    <>
      <JsonLd data={createPageStructuredData({ ...pageMetadata, path: canonicalPath, pageType: 'CollectionPage' })} />
      <AllBenefitsPage key={listProps.routeKey} initialData={listProps.initialData} initialRequestKey={listProps.initialRequestKey} />
    </>
  );
}

const getListProps = async (
  query: Record<string, string | string[] | undefined>,
  referenceData: Awaited<ReturnType<typeof getPublicReferenceData>>
) => {
  const keyword = firstValue(query.q)?.trim().slice(0, 100);
  const carrierValue = firstValue(query.carrier)?.trim();
  const carrier = isCarrierCode(carrierValue) ? carrierValue : undefined;
  const gradeValue = firstValue(query.grade)?.trim();
  const grade = getBenefitMembershipFilter(carrier, gradeValue, referenceData)?.grade;
  const categoryValue = firstValue(query.category)?.trim();
  const category = toCategoryOptions(referenceData).some((item) => item.id === categoryValue && item.id !== '전체')
    ? categoryValue
    : undefined;
  const pageValue = Number(firstValue(query.page) ?? 1);
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue - 1 : 0;
  const membershipOnly = firstValue(query.membership) === 'mine';
  const invalidGradeFilter = Boolean(gradeValue && !grade);
  const initialData = membershipOnly || invalidGradeFilter
    ? null
    : await getPublicPartnerBenefits({ keyword, carrier, grade, category, page });
  return {
    initialData,
    initialRequestKey: [keyword ?? '', carrier ?? '', category ?? '전체', page + 1, grade ?? ''].join('|'),
    routeKey: `${keyword ?? ''}|${carrier ?? ''}|${grade ?? ''}|${category ?? ''}|${page}|${membershipOnly}`,
  };
};
