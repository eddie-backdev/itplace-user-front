import { useEffect, useState } from 'react';
import { getBenefitDetail } from '../api/benefitDetail';
import type { Platform, PlatformBenefit } from '../types';

export function useMapPreviewTiers(platform: Platform): PlatformBenefit[] {
  const { storeId, partnerId, hasStoreTierOverride } = platform;
  const [resolved, setResolved] = useState<{
    storeId: number;
    partnerId: number;
    tiers: PlatformBenefit[];
    complete: boolean;
  } | null>(null);

  useEffect(() => {
    if (hasStoreTierOverride || !storeId || !partnerId) return;
    let current = true;
    void getBenefitDetail({ storeId, partnerId }).then(({ data }) => {
      if (!current || !data) return;
      const policies = data.policies ?? [data];
      const tiers = policies.filter(policy => !('active' in policy && policy.active === false))
        .flatMap(policy => (policy.tierBenefits ?? [])
          .filter(tier => tier.context?.trim())
          .map(tier => ({
            ...tier,
            benefitId: policy.benefitId,
            carrier: tier.carrier ?? policy.carrier,
            usageType: policy.usageType,
          })));
      setResolved({ storeId, partnerId, tiers, complete: Array.isArray(data.policies) });
    }).catch(() => {
      // Keep the map preview available when the detailed policy request fails.
    });
    return () => { current = false; };
  }, [hasStoreTierOverride, storeId, partnerId]);

  const preview = platform.benefitDetails ?? [];
  if (hasStoreTierOverride || resolved?.storeId !== storeId || resolved.partnerId !== partnerId) return preview;
  return resolved.complete ? resolved.tiers : [...preview, ...resolved.tiers];
}
