import AllBenefitsLayout from '../features/allBenefitsPage';
import type {
  PartnerBenefitDetailResponse,
  PartnerBenefitResponse,
} from '../features/allBenefitsPage/apis/allBenefitsApi';
import styles from '../features/allBenefitsPage/BenefitsExplorer.module.css';

const AllBenefitsPage = ({
  initialData,
  initialRequestKey,
  initialPartnerDetail,
  initialRelatedStores,
}: {
  initialData?: PartnerBenefitResponse | null;
  initialRequestKey?: string;
  initialPartnerDetail?: PartnerBenefitDetailResponse | null;
  initialRelatedStores?: Array<{
    storeId: number;
    storeName: string;
    address: string;
    href: string;
  }>;
}) => {
  return (
    <div className={styles.benefitsWorkspace}>
      <AllBenefitsLayout
        initialData={initialData}
        initialRequestKey={initialRequestKey}
        initialPartnerDetail={initialPartnerDetail}
        initialRelatedStores={initialRelatedStores}
      />
    </div>
  );
};

export default AllBenefitsPage;
