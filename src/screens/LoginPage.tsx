import AuthLayout from '../features/loginPage/layouts/AuthLayout';
import type { AuthPreviewPartner } from '@/features/loginPage/components/common/AuthBenefitsPreview';

const LoginPage = ({
  previewPartners,
  blogOrigin,
}: {
  previewPartners: AuthPreviewPartner[];
  blogOrigin: string | null;
}) => {
  return <AuthLayout previewPartners={previewPartners} blogOrigin={blogOrigin} />;
};

export default LoginPage;
