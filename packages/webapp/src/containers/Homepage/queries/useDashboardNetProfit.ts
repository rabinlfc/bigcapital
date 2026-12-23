import { formatISO } from 'date-fns';
import type { DashboardNetProfitQuery } from '@bigcapital/sdk-ts';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { useDashboardNetProfitQuery } from '@/hooks/query/dashboard/queries';
import { useAbilityContext } from '@/hooks/utils/useAbilityContext';

export function useDashboardNetProfit(
  start: Date,
  end: Date,
  comparison: NonNullable<DashboardNetProfitQuery['comparison']>,
) {
  const ability = useAbilityContext();
  const canRead = ability.can(
    ReportsAction.READ_PROFIT_LOSS,
    AbilitySubject.Report,
  );
  const query = {
    fromDate: formatISO(start, { representation: 'date' }),
    toDate: formatISO(end, { representation: 'date' }),
    comparison,
  };
  const profit = useDashboardNetProfitQuery(query, {
    enabled: canRead,
    // A new comparison leaves the period itself as it was, so keep it shown.
    placeholderData: (previousData, previousQuery) => {
      const previous = previousQuery?.queryKey[2] as
        | DashboardNetProfitQuery
        | undefined;
      return previous?.fromDate === query.fromDate &&
        previous?.toDate === query.toDate
        ? previousData
        : undefined;
    },
  });

  return canRead ? profit : undefined;
}
