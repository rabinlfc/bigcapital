import { useMemo, useState } from 'react';
import intl from 'react-intl-universal';
import { DashboardComparisonSelect } from '../DashboardComparisonSelect';
import { dashboardPeriod } from '../dashboardData';
import { formatDashboardAmount } from '../dashboardFormat';
import { DashboardDateRangeCard } from '../DashboardWidgetCard/DashboardDateRangeCard';
import { useHomepageVisibility } from '../HomepageProvider';
import { useDashboardNetProfit } from '../queries/useDashboardNetProfit';
import { useCardDateRange } from '../useCardDateRange';
import { NetProfitWidgetCardSkeleton } from './NetProfitWidgetCardSkeleton';
import { NetProfitWidgetCardView } from './NetProfitWidgetCardView';
import type { NetProfitWidgetAction } from './NetProfitWidgetCardView';
import type { DashboardComparison } from '../dashboardData';
import { useAppIntlContext } from '@/components/AppIntlProvider';

const reportRoute = '/financial-reports/profit-loss-sheet';

export function NetProfitWidgetCard() {
  const [dateRange, setDateRange] = useCardDateRange();
  const [comparison, setComparison] = useState<DashboardComparison>(
    dashboardPeriod.comparison,
  );
  const { showSensitiveData } = useHomepageVisibility();
  const [start, end] = dateRange;
  const result = useDashboardNetProfit(start, end, comparison);
  const profit = result?.isSuccess ? result.data : undefined;
  const { currentLocale } = useAppIntlContext();
  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(currentLocale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format,
    [currentLocale],
  );
  const formatAmount = (amount: number) =>
    formatDashboardAmount(amount, profit?.currencyCode);

  const title = intl.get('homepage.net_profit.title');
  const actionsLabel = intl.get('homepage.widget_actions', { title });
  const actions: NetProfitWidgetAction[] = [
    {
      label: intl.get('homepage.net_profit.report_action'),
      to: reportRoute,
    },
  ];
  const comparisonSelect = (
    <DashboardComparisonSelect
      comparison={comparison}
      onComparisonChange={setComparison}
    />
  );

  return (
    <DashboardDateRangeCard
      title={title}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      hasActions
    >
      {!profit && result?.isPending ? (
        <NetProfitWidgetCardSkeleton
          label={intl.get('homepage.net_profit.loading')}
          title={title}
          actionsLabel={actionsLabel}
          actions={actions}
          comparisonSelect={comparisonSelect}
        />
      ) : (
        <NetProfitWidgetCardView
          title={title}
          actionsLabel={actionsLabel}
          actions={actions}
          profit={profit}
          statusLabel={
            profit
              ? undefined
              : intl.get(
                  result?.isPending
                    ? 'homepage.net_profit.loading'
                    : 'homepage.net_profit.unavailable',
                )
          }
          isComparisonLoading={result?.isPlaceholderData}
          showSensitiveData={showSensitiveData}
          dateRange={dateRange}
          comparisonSelect={comparisonSelect}
          chartLabel={intl.get('homepage.net_profit.chart_label')}
          formatDate={formatDate}
          formatAmount={formatAmount}
        />
      )}
    </DashboardDateRangeCard>
  );
}
