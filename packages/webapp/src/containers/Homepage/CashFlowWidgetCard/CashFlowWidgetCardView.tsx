import {
  Button,
  Classes,
  Menu,
  MenuItem,
  Popover,
  PopupKind,
} from '@blueprintjs/core';
import classNames from 'classnames';
import { Link, useHistory } from 'react-router-dom';
import {
  CumulativeChart,
  cumulativeChartHeight,
} from '../CumulativeChart/CumulativeChart';
import { useCumulativeSeries } from '../CumulativeChart/useCumulativeSeries';
import { HiddenDashboardChart } from '../DashboardSensitiveData';
import { DashboardWidgetCard } from '../DashboardWidgetCard/DashboardWidgetCard';
import cardStyles from '../DashboardWidgetCard/DashboardWidgetCard.module.css';
import { cashFlowLines } from './cashFlowLines';
import { CashFlowMetrics } from './CashFlowMetrics';
import styles from './CashFlowWidgetCard.module.css';
import type { DashboardAmountFormatter } from '../dashboardFormat';
import type { DashboardDateRange } from '../dashboardTypes';
import type { DashboardCashFlowResponse } from '@bigcapital/sdk-ts';
import { Icon } from '@/components/Icon';

const seriesKeys = cashFlowLines.map(({ key }) => key);

export interface CashFlowWidgetAction {
  label: string;
  to: string;
}

export interface CashFlowWidgetCardViewProps {
  title: string;
  formatSubtitle: (date: string) => string;
  actionsLabel: string;
  actions: readonly CashFlowWidgetAction[];
  cashFlow?: DashboardCashFlowResponse;
  statusLabel?: string;
  showSensitiveData: boolean;
  chartLabel: string;
  dateRange: DashboardDateRange;
  formatDate: (date: number) => string;
  formatAmount: DashboardAmountFormatter;
  openingBalanceLabel: string;
  cashInLabel: string;
  cashOutLabel: string;
  netChangeLabel: string;
  reportLabel: string;
  reportTo: string;
}

/**
 * Pure cash flow widget card: renders the given cash flow state without
 * fetching data or depending on query state.
 */
export function CashFlowWidgetCardView({
  title,
  formatSubtitle,
  actionsLabel,
  actions,
  cashFlow,
  statusLabel,
  showSensitiveData,
  chartLabel,
  dateRange,
  formatDate,
  formatAmount,
  openingBalanceLabel,
  cashInLabel,
  cashOutLabel,
  netChangeLabel,
  reportLabel,
  reportTo,
}: CashFlowWidgetCardViewProps) {
  const history = useHistory();
  // The metrics follow the scrubbed day, and rest on the whole period.
  const { series, activePoint, setActiveDate } = useCumulativeSeries(
    cashFlow?.history,
    seriesKeys,
    dateRange,
  );

  return (
    <DashboardWidgetCard
      className={styles.card}
      title={title}
      subtitle={
        cashFlow &&
        formatSubtitle(
          activePoint ? formatDate(activePoint.date) : cashFlow.formattedToDate,
        )
      }
      actions={
        <Popover
          minimal
          placement="bottom-end"
          popupKind={PopupKind.MENU}
          shouldReturnFocusOnClose
          content={
            <Menu aria-label={actionsLabel}>
              {actions.map(({ label, to }) => (
                <MenuItem
                  key={to}
                  text={label}
                  tagName="button"
                  onClick={() => history.push(to)}
                />
              ))}
            </Menu>
          }
        >
          <Button
            minimal
            small
            className={cardStyles.actionButton}
            aria-label={actionsLabel}
            icon={<Icon icon="more-h-16" iconSize={16} aria-hidden />}
          />
        </Popover>
      }
    >
      <div className={styles.chartColumn}>
        {cashFlow ? (
          showSensitiveData ? (
            <CumulativeChart
              ariaLabel={chartLabel}
              series={series}
              lines={cashFlowLines}
              dateRange={dateRange}
              formatDate={formatDate}
              onActiveDateChange={setActiveDate}
            />
          ) : (
            <HiddenDashboardChart height={cumulativeChartHeight} />
          )
        ) : (
          <p className={styles.status} role="status">
            {statusLabel}
          </p>
        )}
        <Link
          className={classNames(
            styles.reportButton,
            Classes.BUTTON,
            Classes.MINIMAL,
            Classes.SMALL,
          )}
          to={reportTo}
        >
          {reportLabel}
        </Link>
      </div>

      {cashFlow ? (
        <CashFlowMetrics
          totals={
            activePoint
              ? {
                  openingBalance: cashFlow.openingBalance,
                  cashIn: activePoint.cashIn,
                  cashOut: activePoint.cashOut,
                  netChange: activePoint.cashIn - activePoint.cashOut,
                }
              : cashFlow
          }
          openingBalanceLabel={openingBalanceLabel}
          cashInLabel={cashInLabel}
          cashOutLabel={cashOutLabel}
          netChangeLabel={netChangeLabel}
          showSensitiveData={showSensitiveData}
          formatAmount={formatAmount}
        />
      ) : null}
    </DashboardWidgetCard>
  );
}
