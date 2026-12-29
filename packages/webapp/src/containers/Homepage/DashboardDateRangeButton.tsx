import { Button, Popover, PopupKind } from '@blueprintjs/core';
import {
  DateRangePicker,
  type DateRangePickerProps,
} from '@blueprintjs/datetime';
import { CaretDownIcon } from '@blueprintjs/icons/next';
import { ar, enUS, es, sv } from 'date-fns/locale';
import { useState } from 'react';
import intl from 'react-intl-universal';
import {
  findDateRangeLabel,
  getDateRangePickerOptions,
} from './getDateRangePickerOptions';
import type { DashboardDateRange } from './dashboardTypes';
import { useAppIntlContext } from '@/components/AppIntlProvider';
import { useCurrentOrganizationMetadata } from '@/hooks/query/organization/queries';
import { useDateInputFormatter } from '@/hooks/useDateInputFormatter';

const calendarLocales = { ar, en: enUS, es, sv };

interface DashboardDateRangeButtonProps {
  /** Names the card, as every card has its own range. */
  title: string;
  className?: string;
  range: DashboardDateRange;
  onRangeChange: (range: DashboardDateRange) => void;
}

export function DashboardDateRangeButton({
  title,
  className,
  range,
  onRangeChange,
}: DashboardDateRangeButtonProps) {
  const fiscalYear = useCurrentOrganizationMetadata()?.fiscalYear;
  const { currentLocale, direction } = useAppIntlContext();
  const { formatDate } = useDateInputFormatter();
  const calendarLocale =
    calendarLocales[currentLocale as keyof typeof calendarLocales] ?? enUS;
  const { maxDate, shortcuts } = getDateRangePickerOptions(fiscalYear);
  const [isOpen, setIsOpen] = useState(false);
  const [start, end] = range;
  const labelKey = findDateRangeLabel(shortcuts, range);
  const label = labelKey && intl.get(labelKey);
  const dates = `${formatDate(start)} – ${formatDate(end)}`;

  const handleRangeChange: NonNullable<DateRangePickerProps['onChange']> = ([
    nextStart,
    nextEnd,
  ]) => {
    if (nextStart && nextEnd) {
      onRangeChange([nextStart, nextEnd]);
      setIsOpen(false);
    }
  };

  return (
    <Popover
      isOpen={isOpen}
      onInteraction={setIsOpen}
      placement="bottom-end"
      popupKind={PopupKind.DIALOG}
      shouldReturnFocusOnClose
      content={
        <div role="dialog" aria-label={intl.get('homepage.date_range.picker')}>
          <DateRangePicker
            allowSingleDayRange
            defaultValue={range}
            locale={calendarLocale}
            dayPickerProps={{ dir: direction }}
            maxDate={maxDate}
            onChange={handleRangeChange}
            shortcuts={shortcuts.map(({ dateRange, label }) => ({
              dateRange,
              label: intl.get(label),
            }))}
          />
        </div>
      }
    >
      <Button
        type="button"
        active={isOpen}
        variant="minimal"
        size="small"
        endIcon={<CaretDownIcon />}
        ellipsizeText
        className={className}
        title={dates}
        aria-label={`${title}, ${intl.get('homepage.date_range.prefix')} ${
          label ? `${label}, ${dates}` : dates
        }`}
      >
        {label ?? dates}
      </Button>
    </Popover>
  );
}
