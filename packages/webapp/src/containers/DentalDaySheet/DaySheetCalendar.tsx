import { Tooltip } from '@blueprintjs/core';
import classNames from 'classnames';
import moment from 'moment';
import intl from 'react-intl-universal';
import styles from './DentalDaySheet.module.scss';
import {
  DATE_FORMAT,
  getCalendarWeeks,
  getChannelTotals,
  sumDayAmounts,
  sumInvoices,
} from './utils';
import type { ChannelTotals, DaySheets, DepositInvoice } from './utils';

interface DaySheetCalendarProps {
  /** Any date of the month. */
  month: string;
  sheets: DaySheets;
  invoices: DepositInvoice[];
  formatAmount: (amount: number) => string;
  onSelectDate: (date: string) => void;
}

interface DayBreakdownProps {
  totals: ChannelTotals[];
  formatAmount: (amount: number) => string;
}

/** Deposits of the day by the type, grouped by whether they're invoiced. */
function DayBreakdown({ totals, formatAmount }: DayBreakdownProps) {
  return (
    <div className={styles.breakdown}>
      {(['invoiced', 'pending'] as const).map((status) => {
        const rows = totals.filter((channel) => channel[status] > 0);
        if (rows.length === 0) return null;

        return (
          <div key={status}>
            <div className={styles.breakdownStatus}>
              {intl.get(
                status === 'invoiced'
                  ? 'dental_day_sheet.invoiced'
                  : 'dental_day_sheet.not_invoiced',
              )}
            </div>
            {rows.map((channel) => (
              <div key={channel.key} className={styles.breakdownRow}>
                <span>{intl.get(channel.label)}</span>
                <strong>{formatAmount(channel[status])}</strong>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/** Month grid with the deposits of each day, a click opens the day. */
export function DaySheetCalendar({
  month,
  sheets,
  invoices,
  formatAmount,
  onSelectDate,
}: DaySheetCalendarProps) {
  const today = moment().format(DATE_FORMAT);
  const weeks = getCalendarWeeks(month);

  const renderDay = (date: string) => {
    const day = moment(date, DATE_FORMAT);
    const dayInvoices = invoices.filter((invoice) => invoice.date === date);
    const invoiced = sumInvoices(dayInvoices);
    const pending = sumDayAmounts(sheets[date]);
    const totals = getChannelTotals(dayInvoices, sheets[date]);

    return (
      <Tooltip
        key={date}
        placement="top"
        disabled={totals.length === 0}
        content={<DayBreakdown totals={totals} formatAmount={formatAmount} />}
        // The day itself is the target, a wrapper would break the grid.
        renderTarget={({ isOpen: _isOpen, className, ref, ...targetProps }) => (
          <button
            {...targetProps}
            ref={ref}
            type="button"
            className={classNames(className, styles.day, {
              [styles.outside]: !day.isSame(
                moment(month, DATE_FORMAT),
                'month',
              ),
              [styles.today]: date === today,
            })}
            // The deposits are entered once received.
            disabled={date > today}
            aria-current={date === today ? 'date' : undefined}
            data-date={date}
            onClick={() => onSelectDate(date)}
          >
            <span className={styles.dayNumber}>
              <span className={styles.srOnly}>{day.format('dddd, LL')}</span>
              <span aria-hidden>{day.date()}</span>
            </span>
            {invoiced > 0 && (
              <span className={styles.invoiced}>
                <strong>{formatAmount(invoiced)}</strong>
                <small>{intl.get('dental_day_sheet.invoiced')}</small>
              </span>
            )}
            {pending > 0 && (
              <span className={styles.pending}>
                <strong>{formatAmount(pending)}</strong>
                <small>{intl.get('dental_day_sheet.not_invoiced')}</small>
              </span>
            )}
          </button>
        )}
      />
    );
  };

  return (
    <div className={styles.calendar}>
      <div className={styles.weekdays} aria-hidden>
        {weeks[0].map((date) => (
          <span key={date}>{moment(date, DATE_FORMAT).format('ddd')}</span>
        ))}
      </div>
      <div className={styles.days}>{weeks.flat().map(renderDay)}</div>
    </div>
  );
}
