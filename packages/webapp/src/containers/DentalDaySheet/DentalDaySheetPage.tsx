import { Button, Callout, Intent } from '@blueprintjs/core';
import moment from 'moment';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { DaySheetCalendar } from './DaySheetCalendar';
import { DaySheetDialog } from './DaySheetDialog';
import styles from './DentalDaySheet.module.scss';
import { useDaySheets } from './useDaySheets';
import { useDepositInvoices } from './useDepositInvoices';
import { DATE_FORMAT, getCalendarWeeks, sumInvoices } from './utils';
import { DashboardInsider, DashboardPageContent } from '@/components';
import { useCurrentOrganizationBaseCurrency } from '@/hooks/query';
import { formattedAmount } from '@/utils';

/** Calendar of the dental practice deposits, see the feature flag. */
export function DentalDaySheetPage() {
  const [month, setMonth] = useState(() =>
    moment().startOf('month').format(DATE_FORMAT),
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const { sheets, saveDay } = useDaySheets();
  const baseCurrency = useCurrentOrganizationBaseCurrency();

  const days = getCalendarWeeks(month).flat();
  const { invoices, isLoading, isError } = useDepositInvoices(
    days[0],
    days[days.length - 1],
  );
  const monthMoment = moment(month, DATE_FORMAT);
  const isCurrentMonth = monthMoment.isSame(moment(), 'month');
  const monthTotal = sumInvoices(
    invoices.filter(({ date }) => date.slice(0, 7) === month.slice(0, 7)),
  );

  const formatAmount = (amount: number): string =>
    formattedAmount(amount, baseCurrency);

  const moveMonth = (offset: number) => () =>
    setMonth(monthMoment.clone().add(offset, 'month').format(DATE_FORMAT));

  return (
    <DashboardInsider name={'dental-day-sheet'} loading={isLoading}>
      <DashboardPageContent>
        <div className={styles.page}>
          <div className={styles.toolbar}>
            <Button
              variant="minimal"
              icon="chevron-left"
              aria-label={intl.get('dental_day_sheet.previous_month')}
              onClick={moveMonth(-1)}
            />
            <h2 className={styles.month} aria-live="polite">
              {monthMoment.format('MMMM YYYY')}
            </h2>
            <Button
              variant="minimal"
              icon="chevron-right"
              aria-label={intl.get('dental_day_sheet.next_month')}
              disabled={isCurrentMonth}
              onClick={moveMonth(1)}
            />
            <span className={styles.monthTotal}>
              {intl.get('dental_day_sheet.month_total')}{' '}
              <strong>{formatAmount(monthTotal)}</strong>
            </span>
          </div>

          {isError && (
            <Callout intent={Intent.DANGER} className={styles.callout}>
              {intl.get('dental_day_sheet.load_failed')}
            </Callout>
          )}
          <DaySheetCalendar
            month={month}
            sheets={sheets}
            invoices={invoices}
            formatAmount={formatAmount}
            onSelectDate={setSelectedDate}
          />
          <p className={styles.hint}>
            {intl.get('dental_day_sheet.storage_hint')}
          </p>
        </div>
      </DashboardPageContent>

      {selectedDate && (
        <DaySheetDialog
          key={selectedDate}
          date={selectedDate}
          amounts={sheets[selectedDate]}
          formatAmount={formatAmount}
          onSave={saveDay}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </DashboardInsider>
  );
}
