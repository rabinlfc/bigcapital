import classNames from 'classnames';
import { DashboardDateRangeButton } from '../DashboardDateRangeButton';
import styles from './DashboardDateRangeCard.module.css';
import type { DashboardDateRange } from '../dashboardTypes';
import type { ReactNode } from 'react';

interface DashboardDateRangeCardProps {
  title: string;
  dateRange: DashboardDateRange;
  onDateRangeChange: (dateRange: DashboardDateRange) => void;
  /** Whether the card has an actions menu to leave room for. */
  hasActions?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Overlays a date range picker on a card's header. It sits outside the card so
 * that it keeps focus while the card swaps to its skeleton for a new range.
 */
export function DashboardDateRangeCard({
  title,
  dateRange,
  onDateRangeChange,
  hasActions = false,
  className,
  children,
}: DashboardDateRangeCardProps) {
  return (
    <div
      className={classNames(
        styles.root,
        { [styles.withActions]: hasActions },
        className,
      )}
    >
      <div className={styles.picker}>
        <DashboardDateRangeButton
          title={title}
          className={styles.button}
          range={dateRange}
          onRangeChange={onDateRangeChange}
        />
      </div>
      {children}
    </div>
  );
}
