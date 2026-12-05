import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import PartnerBenefitPage from '@/screens/PartnerBenefitPage';
import { createPageMetadata, SITE_ORIGIN } from '@/lib/metadata';
import { getPublicPartnerBenefitDetailResult } from '@/server/userApi';
import { getCarrierLabel, isCarrierCode, type CarrierCode } from '@/utils/membership';
import { getCarrierBenefitDisplayName } from '@/features/allBenefitsPage/apis/allBenefitsApi';
import { createPartnerSlug } from '@/utils/partnerSeo';
import { getPartnerStorePreviews } from '@/server/storeApi';
import { getStorePath } from '@/utils/storeSeo';

type PartnerPageProps = {
  params: Promise<{ partnerId: string; partnerSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const readPartnerQuery = async (searchParams: PartnerPageProps['searchParams']) => {
  const query = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const carrier = first(query.carrier);
  const initialCarrier = isCarrierCode(carrier) ? carrier : null;
  return {
    initialCarrier,
    membershipOnly: first(query.membership) === 'mine',
  };
};

const withMembershipQuery = (
  path: string,
  carrier: CarrierCode | null,
  membershipOnly: boolean
) => {
  if (!carrier && !membershipOnly) return encodeURI(path);
  const query = new URLSearchParams();
  if (carrier) query.set('carrier', carrier);
  if (membershipOnly) query.set('membership', 'mine');
  return `${encodeURI(path)}?${query}`;
};

const decodeSlug = (slug: string) => {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
};

const labelFromSlug = (slug: string) => decodeSlug(slug).replace(/-/g, ' ').trim();

const getPartnerDescription = (
  partnerName: string,
  carrierGroups?: Array<{ carrier: Parameters<typeof getCarrierLabel>[0] }>
) => {
  const carrierNames = carrierGroups?.map(({ carrier }) => getCarrierLabel(carrier)) ?? [];
  return carrierNames.length > 0
    ? `${partnerName}에서 이용할 수 있는 ${carrierNames.join(', ')} 멤버십 혜택의 등급별 조건, 이용 방법과 제한 사항을 비교하세요.`
    : `${partnerName} 통신사 멤버십 혜택의 등급별 조건, 이용 방법과 제한 사항을 비교하세요.`;
};

export async function generateMetadata({
  params,
  searchParams,
}: PartnerPageProps): Promise<Metadata> {
  const { partnerId, partnerSlug } = await params;
  const numericPartnerId = Number(partnerId);
  const { initialCarrier, membershipOnly } = await readPartnerQuery(searchParams);
  const result = await getPublicPartnerBenefitDetailResult(numericPartnerId);
  if (result.status === 'not-found') notFound();
  const canonicalDetail = result.data;
  const partnerName = canonicalDetail?.partnerName ?? labelFromSlug(partnerSlug) ?? '제휴처';
  const canonicalSlug = canonicalDetail
    ? createPartnerSlug(canonicalDetail.partnerName)
    : partnerSlug;
  const canonicalId = Number.isInteger(numericPartnerId) ? String(numericPartnerId) : partnerId;

  if (canonicalDetail && (partnerId !== canonicalId || decodeSlug(partnerSlug) !== canonicalSlug)) {
    permanentRedirect(
      withMembershipQuery(
        `/benefits/partners/${canonicalId}/${canonicalSlug}`,
        initialCarrier,
        membershipOnly
      )
    );
  }

  return createPageMetadata({
    title: numericPartnerId === 95
      ? `${partnerName} 통신사 멤버십 혜택·주문 방법 | 잇플레이스`
      : `${partnerName} 통신사 멤버십 혜택 | 잇플레이스`,
    description: numericPartnerId === 95
      ? `${getPartnerDescription(partnerName, canonicalDetail?.carrierGroups)} 주문 전 이용 조건과 통신사 공식 안내를 함께 확인하세요.`
      : getPartnerDescription(partnerName, canonicalDetail?.carrierGroups),
    path: `/benefits/partners/${canonicalId}/${canonicalSlug}`,
    image: canonicalDetail?.image ?? undefined,
    noIndex: result.status !== 'success',
  });
}

export default async function PartnerBenefitRoute({ params, searchParams }: PartnerPageProps) {
  const { partnerId, partnerSlug } = await params;
  const numericPartnerId = Number(partnerId);
  const { initialCarrier, membershipOnly } = await readPartnerQuery(searchParams);
  if (!Number.isInteger(numericPartnerId) || numericPartnerId <= 0) notFound();

  const relatedStoresPromise = [12, 17].includes(numericPartnerId)
    ? getPartnerStorePreviews(numericPartnerId)
    : Promise.resolve(null);
  const [result, storeResult] = await Promise.all([
    getPublicPartnerBenefitDetailResult(numericPartnerId),
    relatedStoresPromise,
  ]);
  if (result.status === 'not-found') notFound();

  const detail = result.data;
  const canonicalDetail = detail;
  const partnerName = canonicalDetail?.partnerName ?? labelFromSlug(partnerSlug) ?? '제휴처';
  const canonicalSlug = canonicalDetail
    ? createPartnerSlug(canonicalDetail.partnerName)
    : partnerSlug;
  const canonicalPath = `/benefits/partners/${numericPartnerId}/${canonicalSlug}`;

  if (
    canonicalDetail &&
    (partnerId !== String(numericPartnerId) || decodeSlug(partnerSlug) !== canonicalSlug)
  ) {
    permanentRedirect(withMembershipQuery(canonicalPath, initialCarrier, membershipOnly));
  }
  const description = getPartnerDescription(
    partnerName,
    detail?.carrierGroups
  );
  const structuredBenefits =
    detail?.carrierGroups.flatMap((group) =>
      group.benefits.map((benefit) => ({ benefit, carrier: group.carrier }))
    ) ?? [];
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `${partnerName} 통신사 멤버십 혜택`,
    description,
    url: `${SITE_ORIGIN}${canonicalPath}`,
    isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '홈', item: `${SITE_ORIGIN}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: '전체 멤버십 혜택',
          item: `${SITE_ORIGIN}/benefits`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: partnerName,
          item: `${SITE_ORIGIN}${canonicalPath}`,
        },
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
          url: `${SITE_ORIGIN}${canonicalPath}#benefit-${benefit.benefitId}`,
        },
      })),
    },
  };

  return (
    <>
      {detail ? <JsonLd data={structuredData} /> : null}
      <PartnerBenefitPage
        key={`${numericPartnerId}:${initialCarrier ?? ''}`}
        initialDetail={detail}
        initialCarrier={initialCarrier}
        membershipOnly={membershipOnly}
        relatedStores={storeResult?.status === 'success' ? storeResult.data.map((store) => ({
          storeId: store.storeId,
          storeName: store.storeName,
          address: store.roadAddress?.trim() || store.address?.trim() || '',
          href: getStorePath(store.storeId, store.storeName),
        })) : []}
      />
    </>
  );
}
