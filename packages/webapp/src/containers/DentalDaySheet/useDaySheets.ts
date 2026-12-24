import { useCallback, useState } from 'react';
import { cleanDayAmounts } from './utils';
import type { DayAmounts, DaySheets } from './utils';
import { useAuthOrganizationId } from '@/hooks/state/authentication';

const readSheets = (storageKey: string): DaySheets => {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {};
  } catch {
    return {};
  }
};

/**
 * Keeps the deposits that aren't invoiced yet in this browser, there is no
 * server storage for them. Each organization has its own.
 */
export function useDaySheets() {
  const organizationId = useAuthOrganizationId();
  const storageKey = `bigcapital:dental-day-sheet:${organizationId}`;
  const [sheets, setSheets] = useState(() => readSheets(storageKey));

  const saveDay = useCallback(
    (date: string, amounts: DayAmounts) => {
      // Read again to not drop what another tab has saved meanwhile.
      const { [date]: _previous, ...others } = readSheets(storageKey);
      const dayAmounts = cleanDayAmounts(amounts);
      const nextSheets =
        Object.keys(dayAmounts).length > 0
          ? { ...others, [date]: dayAmounts }
          : others;

      localStorage.setItem(storageKey, JSON.stringify(nextSheets));
      setSheets(nextSheets);
    },
    [storageKey],
  );

  return { sheets, saveDay };
}
