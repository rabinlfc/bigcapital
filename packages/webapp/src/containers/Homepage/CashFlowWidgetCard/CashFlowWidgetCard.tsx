import { useMemo } from 'react';
import intl from 'react-intl-universal';
import { formatDashboardAmount } from '../dashboardFormat';
import { DashboardDateRangeCard } from '../DashboardWidgetCard/DashboardDateRangeCard';
import { useHomepageVisibility } from '../HomepageProvider';
import { useDashboardCashFlow } from '../queries/useDashboardCashFlow';
import { useCardDateRange } from '../useCardDateRange';
import styles from './CashFlowWidgetCard.module.css';
import { CashFlowWidgetCardSkeleton } from './CashFlowWidgetCardSkeleton';
import { CashFlowWidgetCardView } from './CashFlowWidgetCardView';
import type { CashFlowWidgetAction } from './CashFlowWidgetCardView';
import { useAppIntlContext } from '@/components/AppIntlProvider';

const reportRoute = '/financial-reports/cash-flow';

export function CashFlowWidgetCard() {
  const [dateRange, setDateRange] = useCardDateRange();
  const { showSensitiveData } = useHomepageVisibility();
  const { currentLocale } = useAppIntlContext();
  const result = useDashboardCashFlow(...dateRange);
  const cashFlow = result?.isSuccess ? result.data : undefined;
  const formatDate = useMemo(
    () =>
      new Intl.DateTimeFormat(currentLocale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format,
    [currentLocale],
  );
  const formatAmount = (amount: number) =>
    formatDashboardAmount(amount, cashFlow?.currencyCode);

  const title = intl.get('homepage.cash_flow.title');
  const actionsLabel = intl.get('homepage.widget_actions', { title });
  const actions: CashFlowWidgetAction[] = [
    {
      label: intl.get('homepage.cash_flow.view_statement'),
      to: reportRoute,
    },
  ];
  const cashInLabel = intl.get('homepage.cash_flow.cash_in');
  const cashOutLabel = intl.get('homepage.cash_flow.cash_out');
  const netChangeLabel = intl.get('banking.reconciliation.difference');
  const reportLabel = intl.get('homepage.cash_flow.go_to_statement');

  return (
    <DashboardDateRangeCard
      title={title}
      dateRange={dateRange}
      onDateRangeChange={setDateRange}
      hasActions
      className={styles.slot}
    >
      {!cashFlow && result?.isPending ? (
        <CashFlowWidgetCardSkeleton
          label={intl.get('homepage.cash_flow.loading')}
          title={title}
          actionsLabel={actionsLabel}
          actions={actions}
          openingBalanceLabel={intl.get('opening_balance')}
          cashInLabel={cashInLabel}
          cashOutLabel={cashOutLabel}
          netChangeLabel={netChangeLabel}
          reportLabel={reportLabel}
          reportTo={reportRoute}
        />
      ) : (
        <CashFlowWidgetCardView
          title={title}
          formatSubtitle={(date) => intl.get('homepage.as_of', { date })}
          actionsLabel={actionsLabel}
          actions={actions}
          cashFlow={cashFlow}
          statusLabel={
            cashFlow
              ? undefined
              : intl.get(
                  result?.isPending
                    ? 'homepage.cash_flow.loading'
                    : 'homepage.cash_flow.unavailable',
                )
          }
          showSensitiveData={showSensitiveData}
          chartLabel={intl.get('homepage.cash_flow.chart_label')}
          dateRange={dateRange}
          formatDate={formatDate}
          formatAmount={formatAmount}
          openingBalanceLabel={
            cashFlow
              ? intl.get('homepage.cash_flow.opening_balance', {
                  date: cashFlow.formattedFromDate,
                })
              : ''
          }
          cashInLabel={cashInLabel}
          cashOutLabel={cashOutLabel}
          netChangeLabel={netChangeLabel}
          reportLabel={reportLabel}
          reportTo={reportRoute}
        />
      )}
    </DashboardDateRangeCard>
  );
}
