import { useMemo, useState } from 'react';
import intl from 'react-intl-universal';
import { formatDashboardAmount } from '../dashboardFormat';
import { HiddenDashboardChart } from '../DashboardSensitiveData';
import { DashboardDateRangeCard } from '../DashboardWidgetCard/DashboardDateRangeCard';
import { DashboardWidgetCard } from '../DashboardWidgetCard/DashboardWidgetCard';
import { useHomepageVisibility } from '../HomepageProvider';
import { useDashboardIncomeAndExpenses } from '../queries/useDashboardIncomeAndExpenses';
import { useCardDateRange } from '../useCardDateRange';
import { StatementChart, statementChartHeight } from './StatementChart';
import { StatementMetricPicker } from './StatementMetricPicker';
import { getStatementBuckets } from './statementSeries';
import styles from './StatementWidgetCard.module.css';
import type { StatementMetric } from './statementSeries';
import { useAppIntlContext } from '@/components/AppIntlProvider';
import '@/style/components/Skeleton.scss';

const colors: Record<StatementMetric, string> = {
  income: 'var(--homepage-series-1)',
  expenses: 'var(--homepage-series-2)',
  netProfit: 'var(--homepage-profit)',
};

/** Income, expenses and net profit of a period, one metric at a time. */
export function StatementWidgetCard() {
  const [dateRange, setDateRange] = useCardDateRange();
  const [metric, setMetric] = useState<StatementMetric>('income');
  const { showSensitiveData } = useHomepageVisibility();
  const { currentLocale } = useAppIntlContext();
  const [start, end] = dateRange;
  const result = useDashboardIncomeAndExpenses(start, end);
  const activity = result?.data;
  const buckets = useMemo(
    () => activity && getStatementBuckets(activity.history, dateRange),
    [activity, dateRange],
  );

  // Without access to the profit and loss report there is nothing to show.
  if (!result) {
    return null;
  }
  const title = intl.get('homepage.statement.title');
  const labels: Record<StatementMetric, string> = {
    income: intl.get('income'),
    expenses: intl.get('expenses'),
    netProfit: intl.get('homepage.statement.net_profit'),
  };
  const formatAmount = (amount: number) =>
    formatDashboardAmount(amount, activity?.currencyCode);

  return (
    <DashboardDateRangeCard
      title={title}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
    >
      <DashboardWidgetCard title={title}>
        {!activity && !result.isPending ? (
          <p className={styles.status} role="status">
            {intl.get('homepage.statement.unavailable')}
          </p>
        ) : (
          <>
            <StatementMetricPicker
              buckets={buckets}
              metric={metric}
              onMetricChange={setMetric}
              labels={labels}
              colors={colors}
              formatAmount={formatAmount}
              showSensitiveData={showSensitiveData}
            />
            {!activity || !buckets ? (
              <div
                role="status"
                aria-label={intl.get('homepage.statement.loading')}
              >
                <span
                  className={`skeleton ${styles.skeletonChart}`}
                  style={{ blockSize: statementChartHeight }}
                  aria-hidden="true"
                />
              </div>
            ) : showSensitiveData ? (
              <>
                <StatementChart
                  // A new range starts over with its own highlight.
                  key={`${start.getTime()}-${end.getTime()}`}
                  buckets={buckets}
                  metric={metric}
                  metricLabel={labels[metric]}
                  color={colors[metric]}
                  locale={currentLocale}
                  formatAmount={formatAmount}
                />
                <div className={styles.footer}>
                  <span>{intl.get('homepage.statement.hint')}</span>
                  <span className={styles.trendKey}>
                    {intl.get('homepage.statement.trend')}
                  </span>
                </div>
              </>
            ) : (
              <HiddenDashboardChart height={statementChartHeight} />
            )}
          </>
        )}
      </DashboardWidgetCard>
    </DashboardDateRangeCard>
  );
}
