import { DatePickerUtils, type DateRangeShortcut } from '@blueprintjs/datetime';
import { isSameDay, max, startOfToday, subDays, subYears } from 'date-fns';
import type { DashboardDateRange } from './dashboardTypes';
import { getFiscalYearPeriod } from '@/utils/fiscal-year';

// Match Blueprint's inclusive shortcuts, including month-end rollover.
const getPastMonths = (today: Date, months: number): DashboardDateRange => [
  new Date(today.getFullYear(), today.getMonth() - months, today.getDate() + 1),
  today,
];

/** Label key of the preset covering exactly the given days, if any. */
export function findDateRangeLabel(
  shortcuts: DateRangeShortcut[],
  [start, end]: DashboardDateRange,
): string | undefined {
  return shortcuts.find(
    ({ dateRange: [from, to] }) =>
      from && to && isSameDay(from, start) && isSameDay(to, end),
  )?.label;
}

export function getDateRangePickerOptions(fiscalYear?: string): {
  maxDate: Date;
  shortcuts: DateRangeShortcut[];
} {
  const today = startOfToday();
  const yesterday = subDays(today, 1);
  const currentYear = getFiscalYearPeriod(fiscalYear, today);
  const previousYear = getFiscalYearPeriod(fiscalYear, subYears(today, 1));

  return {
    maxDate: max([DatePickerUtils.getDefaultMaxDate(), currentYear.toDate]),
    shortcuts: [
      { label: 'today', dateRange: [today, today] },
      {
        label: 'homepage.date_range.yesterday',
        dateRange: [yesterday, yesterday],
      },
      {
        label: 'homepage.date_range.fiscal_year',
        dateRange: [currentYear.fromDate, currentYear.toDate],
      },
      {
        label: 'homepage.date_range.previous_fiscal_year',
        dateRange: [previousYear.fromDate, previousYear.toDate],
      },
      {
        label: 'homepage.date_range.past_week',
        dateRange: [subDays(today, 6), today],
      },
      {
        label: 'homepage.date_range.past_month',
        dateRange: getPastMonths(today, 1),
      },
      {
        label: 'homepage.date_range.past_three_months',
        dateRange: getPastMonths(today, 3),
      },
      {
        label: 'homepage.date_range.past_six_months',
        dateRange: getPastMonths(today, 6),
      },
      {
        label: 'homepage.date_range.past_year',
        dateRange: getPastMonths(today, 12),
      },
      {
        label: 'homepage.date_range.past_two_years',
        dateRange: getPastMonths(today, 24),
      },
    ],
  };
}
