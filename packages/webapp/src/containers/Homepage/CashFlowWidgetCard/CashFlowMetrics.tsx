import { DashboardMoney } from '../DashboardSensitiveData';
import cardStyles from '../DashboardWidgetCard/DashboardWidgetCard.module.css';
import { cashFlowLines } from './cashFlowLines';
import styles from './CashFlowWidgetCard.module.css';
import type { DashboardAmountFormatter } from '../dashboardFormat';
import type { DashboardCashFlowResponse } from '@bigcapital/sdk-ts';

interface CashFlowMetricsProps {
  totals: Pick<
    DashboardCashFlowResponse,
    'openingBalance' | 'cashIn' | 'cashOut' | 'netChange'
  >;
  openingBalanceLabel: string;
  cashInLabel: string;
  cashOutLabel: string;
  netChangeLabel: string;
  showSensitiveData: boolean;
  formatAmount: DashboardAmountFormatter;
}

export function CashFlowMetrics({
  totals,
  openingBalanceLabel,
  cashInLabel,
  cashOutLabel,
  netChangeLabel,
  showSensitiveData,
  formatAmount,
}: CashFlowMetricsProps) {
  const metrics = [
    ['openingBalance', openingBalanceLabel],
    ['cashIn', cashInLabel],
    ['cashOut', cashOutLabel],
    ['netChange', netChangeLabel],
  ] as const;

  return (
    <dl className={styles.metrics}>
      {metrics.map(([key, label]) => {
        const color = cashFlowLines.find((line) => line.key === key)?.color;
        return (
          <div className={cardStyles.metric} key={key}>
            <dt>
              {color && (
                <span
                  aria-hidden="true"
                  className={styles.swatch}
                  style={{ borderColor: color }}
                />
              )}
              {label}
            </dt>
            <dd className={cardStyles.amount}>
              <DashboardMoney
                amount={totals[key]}
                visible={showSensitiveData}
                format={formatAmount}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
