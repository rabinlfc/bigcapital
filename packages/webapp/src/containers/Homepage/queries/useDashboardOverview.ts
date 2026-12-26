import { formatISO, startOfToday } from 'date-fns';
import { useDashboardOverviewQuery } from '@/hooks/query/dashboard/queries';
import { useCurrentOrganizationMetadata } from '@/hooks/query/organization/queries';
import { getFiscalYearPeriod } from '@/utils/fiscal-year';

/** Record counts with their growth since the fiscal year started. */
export function useDashboardOverview() {
  const fiscalYear = useCurrentOrganizationMetadata()?.fiscalYear;
  const { fromDate } = getFiscalYearPeriod(fiscalYear, startOfToday());

  return useDashboardOverviewQuery({
    fromDate: formatISO(fromDate, { representation: 'date' }),
  });
}
