import { startOfToday } from 'date-fns';
import { useMemo, useState } from 'react';
import type { DashboardDateRange } from './dashboardTypes';
import { useCurrentOrganizationMetadata } from '@/hooks/query/organization/queries';
import { getFiscalYearPeriod } from '@/utils/fiscal-year';

/** A card's own date range, which is the current fiscal year until changed. */
export function useCardDateRange() {
  const fiscalYear = useCurrentOrganizationMetadata()?.fiscalYear;
  const [selectedRange, setDateRange] = useState<DashboardDateRange | null>(
    null,
  );
  const defaultRange = useMemo<DashboardDateRange>(() => {
    const { fromDate, toDate } = getFiscalYearPeriod(
      fiscalYear,
      startOfToday(),
    );
    return [fromDate, toDate];
  }, [fiscalYear]);

  return [selectedRange ?? defaultRange, setDateRange] as const;
}
