import { Button, Menu, MenuItem, Popover, PopupKind } from '@blueprintjs/core';
import classNames from 'classnames';
import { useHistory } from 'react-router-dom';
import {
  CumulativeChart,
  cumulativeChartHeight,
} from '../CumulativeChart/CumulativeChart';
import { useCumulativeSeries } from '../CumulativeChart/useCumulativeSeries';
import {
  DashboardMoney,
  HiddenDashboardChart,
} from '../DashboardSensitiveData';
import { DashboardWidgetCard } from '../DashboardWidgetCard/DashboardWidgetCard';
import cardStyles from '../DashboardWidgetCard/DashboardWidgetCard.module.css';
import styles from './NetProfitWidgetCard.module.css';
import type { DashboardAmountFormatter } from '../dashboardFormat';
import type { DashboardDateRange } from '../dashboardTypes';
import type { DashboardNetProfitResponse } from '@bigcapital/sdk-ts';
import type { ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import '@/style/components/Skeleton.scss';

const seriesKeys = ['amount'] as const;

export interface NetProfitWidgetAction {
  label: string;
  to: string;
}

export interface NetProfitWidgetCardViewProps {
  title: string;
  actionsLabel: string;
  actions: readonly NetProfitWidgetAction[];
  profit?: DashboardNetProfitResponse;
  statusLabel?: string;
  showSensitiveData: boolean;
  dateRange: DashboardDateRange;
  comparisonSelect: ReactNode;
  /** Whether the previous amount still belongs to another comparison. */
  isComparisonLoading?: boolean;
  chartLabel: string;
  formatDate: (date: number) => string;
  formatAmount: DashboardAmountFormatter;
}

/**
 * Pure net profit widget card: renders the given profit state without
 * fetching data or depending on query state.
 */
export function NetProfitWidgetCardView({
  title,
  actionsLabel,
  actions,
  profit,
  statusLabel,
  showSensitiveData,
  dateRange,
  comparisonSelect,
  isComparisonLoading,
  chartLabel,
  formatDate,
  formatAmount,
}: NetProfitWidgetCardViewProps) {
  const history = useHistory();
  // The headline follows the scrubbed day, and rests on the period total.
  const { series, activePoint, setActiveDate } = useCumulativeSeries(
    profit?.history,
    seriesKeys,
    dateRange,
  );

  return (
    <DashboardWidgetCard
      title={title}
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
      {profit ? (
        <>
          <div className={styles.comparison}>
            <span className={styles.profitAmount}>
              <DashboardMoney
                amount={activePoint?.amount ?? profit.current}
                visible={showSensitiveData}
                format={formatAmount}
              />
            </span>
            {activePoint ? (
              <span className={styles.previousAmount}>
                {formatDate(activePoint.date)}
              </span>
            ) : (
              <span
                className={styles.previousAmount}
                title={`${profit.comparisonFromDate} – ${profit.comparisonToDate}`}
              >
                {isComparisonLoading ? (
                  <span
                    className={classNames(
                      'skeleton',
                      styles.skeletonPreviousAmount,
                    )}
                    aria-hidden="true"
                  />
                ) : (
                  <DashboardMoney
                    amount={profit.previous}
                    visible={showSensitiveData}
                    format={formatAmount}
                  />
                )}
                {comparisonSelect}
              </span>
            )}
          </div>
          <div className={styles.chart}>
            {showSensitiveData ? (
              <CumulativeChart
                ariaLabel={chartLabel}
                series={series}
                dateRange={dateRange}
                lines={[
                  {
                    key: 'amount',
                    color:
                      profit.current < 0
                        ? 'var(--homepage-loss)'
                        : 'var(--homepage-profit)',
                  },
                ]}
                formatDate={formatDate}
                onActiveDateChange={setActiveDate}
              />
            ) : (
              <HiddenDashboardChart height={cumulativeChartHeight} />
            )}
          </div>
        </>
      ) : (
        <p className={styles.status} role="status">
          {statusLabel}
        </p>
      )}
    </DashboardWidgetCard>
  );
}
