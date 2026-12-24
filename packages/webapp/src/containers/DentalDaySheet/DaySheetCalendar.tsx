import classNames from 'classnames';
import moment from 'moment';
import intl from 'react-intl-universal';
import styles from './DentalDaySheet.module.scss';
import {
  DATE_FORMAT,
  getCalendarWeeks,
  sumDayAmounts,
  sumInvoices,
} from './utils';
import type { DaySheets, DepositInvoice } from './utils';

interface DaySheetCalendarProps {
  /** Any date of the month. */
  month: string;
  sheets: DaySheets;
  invoices: DepositInvoice[];
  formatAmount: (amount: number) => string;
  onSelectDate: (date: string) => void;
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
    const invoiced = sumInvoices(
      invoices.filter((invoice) => invoice.date === date),
    );
    const pending = sumDayAmounts(sheets[date]);

    return (
      <button
        key={date}
        type="button"
        className={classNames(styles.day, {
          [styles.outside]: !day.isSame(moment(month, DATE_FORMAT), 'month'),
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
