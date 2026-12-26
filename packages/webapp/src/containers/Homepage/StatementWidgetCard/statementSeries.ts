import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  min,
  startOfMonth,
  startOfToday,
  subDays,
} from 'date-fns';
import { toChartDate } from '../CumulativeChart/cumulativeSeries';
import type { DashboardDateRange } from '../dashboardTypes';

export const statementMetrics = ['income', 'expenses', 'netProfit'] as const;

export type StatementMetric = (typeof statementMetrics)[number];

export type StatementAmounts = Record<StatementMetric, number>;

export interface StatementBucket extends StatementAmounts {
  /** UTC midnight of the first and last day of the bucket. */
  start: number;
  end: number;
}

/** Inclusive indexes of the first and last highlighted bucket. */
export type StatementSelection = [first: number, last: number];

export interface StatementHistoryEntry {
  date: string;
  income: number;
  expenses: number;
}

const trendPeriods = 4;

// Rounds away the float noise that long sums gather.
const roundAmount = (amount: number) => Math.round(amount * 100) / 100;

/** First days of the daily, weekly or monthly bars covering the range. */
function getBucketStarts([start, end]: DashboardDateRange): Date[] {
  const days = differenceInCalendarDays(end, start) + 1;
  const starts: Date[] = [];

  if (days > 731) {
    for (
      let date = start;
      date <= end;
      date = addMonths(startOfMonth(date), 1)
    ) {
      starts.push(date);
    }
    return starts;
  }
  const size = days > 92 ? 7 : 1;
  for (let offset = 0; offset < days; offset += size) {
    // A few left-over days join the last week, as their bar would look low.
    if (size === 1 || days - offset > 3) {
      starts.push(addDays(start, offset));
    }
  }
  return starts;
}

/** Adds the daily ledger amounts up into evenly sized bars. */
export function getStatementBuckets(
  history: readonly StatementHistoryEntry[],
  dateRange: DashboardDateRange,
): StatementBucket[] {
  const starts = getBucketStarts(dateRange);
  const buckets = starts.map((start, index) => ({
    start: toChartDate(start),
    end: toChartDate(
      index + 1 < starts.length
        ? min([subDays(starts[index + 1], 1), dateRange[1]])
        : dateRange[1],
    ),
    income: 0,
    expenses: 0,
    netProfit: 0,
  }));

  let index = 0;
  for (const { date, income, expenses } of history) {
    const day = Date.parse(date);
    while (index < buckets.length - 1 && day > buckets[index].end) {
      index += 1;
    }
    const bucket = buckets[index];
    if (!bucket || day < bucket.start || day > bucket.end) {
      continue;
    }
    bucket.income = roundAmount(bucket.income + income);
    bucket.expenses = roundAmount(bucket.expenses + expenses);
    bucket.netProfit = roundAmount(bucket.income - bucket.expenses);
  }
  return buckets;
}

export function sumBuckets(
  buckets: readonly StatementBucket[],
): StatementAmounts {
  const income = roundAmount(buckets.reduce((sum, b) => sum + b.income, 0));
  const expenses = roundAmount(buckets.reduce((sum, b) => sum + b.expenses, 0));
  return { income, expenses, netProfit: roundAmount(income - expenses) };
}

/** Index of the last bar that has started, or has later amounts already. */
function getLastActiveIndex(buckets: readonly StatementBucket[], today: Date) {
  const now = toChartDate(today);
  for (let index = buckets.length - 1; index > 0; index -= 1) {
    const { start, income, expenses } = buckets[index];
    if (start <= now || income || expenses) {
      return index;
    }
  }
  return 0;
}

/** Trailing average of the metric, ending with the last active bar. */
export function getTrend(
  buckets: readonly StatementBucket[],
  metric: StatementMetric,
  today = startOfToday(),
): (number | null)[] {
  const last = getLastActiveIndex(buckets, today);
  return buckets.map((_, index) => {
    if (index > last || index < trendPeriods - 1) {
      return null;
    }
    const window = buckets.slice(index - trendPeriods + 1, index + 1);
    return roundAmount(
      window.reduce((sum, bucket) => sum + bucket[metric], 0) / trendPeriods,
    );
  });
}

/** Highlights the latest quarter of the bars. */
export function getDefaultSelection(
  buckets: readonly StatementBucket[],
  today = startOfToday(),
): StatementSelection {
  const last = getLastActiveIndex(buckets, today);
  const size = Math.max(1, Math.round(buckets.length / 4));
  return [Math.max(0, last - size + 1), last];
}

export type SelectionPart = 'start' | 'end' | 'range';

/** Moves an edge, or the whole selection, without leaving the chart. */
export function moveSelection(
  [first, last]: StatementSelection,
  part: SelectionPart,
  offset: number,
  count: number,
): StatementSelection {
  if (part === 'start') {
    return [Math.min(Math.max(first + offset, 0), last), last];
  }
  if (part === 'end') {
    return [first, Math.max(Math.min(last + offset, count - 1), first)];
  }
  const shift = Math.min(Math.max(offset, -first), count - 1 - last);
  return [first + shift, last + shift];
}
