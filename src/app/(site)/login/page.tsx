import LoginPageClient from '../../clients/LoginPageClient';
import { connection } from 'next/server';
import { cookies } from 'next/headers';
import { createPageMetadata } from '@/lib/metadata';
import partnerCatalog from '@/data/partner-catalog.json';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import type { AuthPreviewPartner } from '@/features/loginPage/components/common/AuthBenefitsPreview';
import {
  getTechBlogReturnUrl,
  isTechBlogReturn,
} from '@/features/loginPage/utils/techBlogReturn.mjs';

export const metadata = createPageMetadata({
  title: '로그인 | 잇플레이스',
  description: '잇플레이스에 로그인해 회원 정보와 관심 혜택을 관리하세요.',
  path: '/login',
  noIndex: true,
});

const featuredPartnerNames = ['GS25', '파리바게뜨', 'CGV'];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[]; oauth?: string; step?: string }>;
}) {
  await connection();
  const [query, cookieStore] = await Promise.all([searchParams, cookies()]);
  const returnTo = typeof query.returnTo === 'string' ? query.returnTo : '';
  const isTechBlogMarker = isTechBlogReturn(returnTo);
  const isOAuthResume =
    cookieStore.get('itplace.techBlogOAuth')?.value === '1' &&
    (Boolean(query.oauth) || query.step === 'oauthIntegration');
  const blogOrigin =
    isTechBlogMarker || isOAuthResume
      ? new URL(getTechBlogReturnUrl('/auth/tech/return')).origin
      : null;

  const partners = partnerCatalog.partners;
  const previewPartners = featuredPartnerNames
    .map((name) => partners.find((partner) => partner.partnerName === name))
    .filter((partner): partner is (typeof partners)[number] => Boolean(partner))
    .concat(
      partners.filter((partner) => !featuredPartnerNames.includes(partner.partnerName)).slice(0, 3)
    )
    .slice(0, 3)
    .map(({ partnerId, partnerName, category, image, carriers }) => ({
      partnerId,
      partnerName,
      category: category ?? '제휴 혜택',
      image,
      carriers,
      href: getPartnerBenefitPath(partnerId, partnerName),
    })) satisfies AuthPreviewPartner[];

  return <LoginPageClient previewPartners={previewPartners} blogOrigin={blogOrigin} />;
}
