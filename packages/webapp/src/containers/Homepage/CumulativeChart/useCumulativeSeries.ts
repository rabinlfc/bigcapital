import { useMemo, useState } from 'react';
import { getCumulativeSeries } from './cumulativeSeries';
import type { DashboardDateRange } from '../dashboardTypes';

/**
 * Builds the running totals and tracks the scrubbed day.
 * `keys` must keep its identity between renders.
 */
export function useCumulativeSeries<TKey extends string>(
  history: ReadonlyArray<{ date: string } & Record<TKey, number>> | undefined,
  keys: readonly TKey[],
  dateRange: DashboardDateRange,
) {
  const [activeDate, setActiveDate] = useState<number | null>(null);
  const series = useMemo(
    () => (history ? getCumulativeSeries(history, keys, dateRange) : []),
    [history, keys, dateRange],
  );
  const activePoint = series.find(({ date }) => date === activeDate);

  return { series, activePoint, setActiveDate };
}
