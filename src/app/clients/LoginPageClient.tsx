'use client';

import PublicRoute from '@/features/loginPage/layouts/PublicRoute';
import LoginPage from '@/screens/LoginPage';
import type { AuthPreviewPartner } from '@/features/loginPage/components/common/AuthBenefitsPreview';

export default function LoginPageClient({
  previewPartners,
  blogOrigin,
}: {
  previewPartners: AuthPreviewPartner[];
  blogOrigin: string | null;
}) {
  if (blogOrigin) {
    return <LoginPage previewPartners={previewPartners} blogOrigin={blogOrigin} />;
  }

  return (
    <PublicRoute>
      <LoginPage previewPartners={previewPartners} blogOrigin={blogOrigin} />
    </PublicRoute>
  );
}
