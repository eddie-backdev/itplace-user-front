import { notFound, permanentRedirect } from 'next/navigation';
import { getPartnerBenefitPath } from '@/utils/partnerSeo';
import { isCarrierCode } from '@/utils/membership';

type Props = {
  params: Promise<{ partnerId: string; partnerSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export default async function LegacyPartnerBenefitRoute({ params, searchParams }: Props) {
  const [{ partnerId }, query] = await Promise.all([params, searchParams]);
  if (!/^\d+$/.test(partnerId)) notFound();
  const id = Number(partnerId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const destination = new URL(getPartnerBenefitPath(id), 'https://itplace.click');
  const carrierValue = first(query.carrier);
  if (isCarrierCode(carrierValue)) destination.searchParams.set('carrier', carrierValue);
  if (first(query.membership) === 'mine') destination.searchParams.set('membership', 'mine');
  permanentRedirect(`${destination.pathname}${destination.search}`);
}
