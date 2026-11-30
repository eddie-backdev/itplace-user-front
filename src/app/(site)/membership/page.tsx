import MembershipLandingPage from '@/screens/MembershipLandingPage';
import JsonLd from '@/components/JsonLd';
import { MEMBERSHIP_INDEX_PAGE } from '@/config/membershipPages';
import { createPageMetadata } from '@/lib/metadata';
import { createCollectionPageStructuredData } from '@/lib/structuredData';

export const metadata = createPageMetadata({
  title: MEMBERSHIP_INDEX_PAGE.title,
  description: MEMBERSHIP_INDEX_PAGE.description,
  path: MEMBERSHIP_INDEX_PAGE.path,
});

export default function MembershipPage() {
  const structuredData = createCollectionPageStructuredData({
    name: MEMBERSHIP_INDEX_PAGE.heading,
    description: MEMBERSHIP_INDEX_PAGE.description,
    path: MEMBERSHIP_INDEX_PAGE.path,
  });

  return (
    <>
      <JsonLd data={structuredData} />
      <MembershipLandingPage />
    </>
  );
}
