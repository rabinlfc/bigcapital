import { useCallback, useMemo } from 'react';
import { useDashboardMeta } from '../query/users/queries';
import { isFeatureFlagEnabled } from '@/constants/featureFlags';

/**
 * Retrieves the dashboard features accessibility.
 */
export const useFeatureCan = () => {
  const { data: dashboardMeta } = useDashboardMeta();

  const features = useMemo(() => {
    return (dashboardMeta?.features ?? []).reduce<Record<string, boolean>>(
      (featuresMap, feature) => {
        featuresMap[feature.name] = feature.isAccessible;
        return featuresMap;
      },
      {},
    );
  }, [dashboardMeta?.features]);

  const featureCan = useCallback(
    (feature: string) => isFeatureFlagEnabled(feature) || !!features[feature],
    [features],
  );

  return { featureCan };
};
