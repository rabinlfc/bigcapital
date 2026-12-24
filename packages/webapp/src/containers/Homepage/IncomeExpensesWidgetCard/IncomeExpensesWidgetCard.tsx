import moment from 'moment';
import { useMemo } from 'react';
import intl from 'react-intl-universal';
import { formatDashboardAmount } from '../dashboardFormat';
import { DashboardDateRangeCard } from '../DashboardWidgetCard/DashboardDateRangeCard';
import { useHomepageVisibility } from '../HomepageProvider';
import { useDashboardIncomeAndExpenses } from '../queries/useDashboardIncomeAndExpenses';
import { useCardDateRange } from '../useCardDateRange';
import { IncomeExpensesWidgetCardSkeleton } from './IncomeExpensesWidgetCardSkeleton';
import { IncomeExpensesWidgetCardView } from './IncomeExpensesWidgetCardView';
import type { IncomeExpensesWidgetSeriesItem } from './IncomeExpensesWidgetCardView';
import { useAppIntlContext } from '@/components/AppIntlProvider';

export function IncomeExpensesWidgetCard() {
  const [dateRange, setDateRange] = useCardDateRange();
  const { showSensitiveData } = useHomepageVisibility();
  const [start, end] = dateRange;
  const result = useDashboardIncomeAndExpenses(start, end);
  const activity = result?.data;
  const { currentLocale } = useAppIntlContext();
  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(currentLocale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format,
    [currentLocale],
  );
  const periodLabel = `${moment(start).format('MMM D, YYYY')} – ${moment(end).format('MMM D, YYYY')}`;
  const formatAmount = (amount: number) =>
    formatDashboardAmount(amount, activity?.currencyCode);

  const series = useMemo<IncomeExpensesWidgetSeriesItem[]>(
    () => [
      {
        key: 'income',
        label: intl.get('income'),
        color: 'var(--homepage-series-1)',
      },
      {
        key: 'expenses',
        label: intl.get('expenses'),
        color: 'var(--homepage-series-2)',
      },
    ],
    [],
  );
  return (
    <DashboardDateRangeCard
      title={intl.get('homepage.income_expenses.title')}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      {!activity && result?.isPending ? (
        <IncomeExpensesWidgetCardSkeleton
          label={intl.get('homepage.income_expenses.loading')}
          title={intl.get('homepage.income_expenses.title')}
          subtitle={periodLabel}
          series={series}
        />
      ) : (
        <IncomeExpensesWidgetCardView
          title={intl.get('homepage.income_expenses.title')}
          subtitle={activity ? periodLabel : undefined}
          activity={activity}
          statusLabel={
            activity
              ? undefined
              : intl.get(
                  result?.isPending
                    ? 'homepage.income_expenses.loading'
                    : 'homepage.income_expenses.unavailable',
                )
          }
          series={series}
          showSensitiveData={showSensitiveData}
          chartLabel={intl.get('homepage.income_expenses.chart_label')}
          dateRange={dateRange}
          formatDate={formatDate}
          formatAmount={formatAmount}
        />
      )}
    </DashboardDateRangeCard>
  );
}
