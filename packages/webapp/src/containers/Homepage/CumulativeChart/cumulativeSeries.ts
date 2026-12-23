import { eachDayOfInterval, formatISO, startOfToday, subDays } from 'date-fns';
import type { DashboardDateRange } from '../dashboardTypes';

export type CumulativePoint<TKey extends string> = {
  /** UTC midnight of the day. */
  date: number;
} & Record<TKey, number>;

/** Calendar day as UTC midnight, so the axis ignores daylight saving. */
export const toChartDate = (date: Date) =>
  Date.parse(formatISO(date, { representation: 'date' }));

/**
 * Runs the daily amounts into totals for every day of the range. The lines
 * stop today, unless the ledger already has later amounts in the range.
 */
export function getCumulativeSeries<TKey extends string>(
  history: ReadonlyArray<{ date: string } & Record<TKey, number>>,
  keys: readonly TKey[],
  [start, end]: DashboardDateRange,
  today = startOfToday(),
): CumulativePoint<TKey>[] {
  const entries = history.filter((entry) => keys.some((key) => entry[key]));
  const lastEntry = entries.length
    ? Date.parse(entries[entries.length - 1].date)
    : -Infinity;
  const lastDate = Math.max(toChartDate(today), lastEntry);

  let next = 0;
  const totals = Object.fromEntries(keys.map((key) => [key, 0])) as Record<
    TKey,
    number
  >;
  const points: CumulativePoint<TKey>[] = [];
  for (const date of eachDayOfInterval({ start, end }).map(toChartDate)) {
    if (date > lastDate && points.length) {
      break;
    }
    while (next < entries.length && Date.parse(entries[next].date) <= date) {
      for (const key of keys) {
        // Rounds away the float noise that long sums gather.
        totals[key] =
          Math.round((totals[key] + entries[next][key]) * 100) / 100;
      }
      next += 1;
    }
    points.push({ date, ...totals });
  }
  // A single day needs a zero point before it to draw a line at all.
  if (points.length === 1) {
    const zeros = Object.fromEntries(keys.map((key) => [key, 0])) as Record<
      TKey,
      number
    >;
    points.unshift({ date: toChartDate(subDays(start, 1)), ...zeros });
  }
  return points;
}
