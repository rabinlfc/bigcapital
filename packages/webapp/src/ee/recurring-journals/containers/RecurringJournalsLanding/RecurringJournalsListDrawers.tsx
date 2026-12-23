import { DRAWERS } from '@/constants/drawers';
import { index as RecurringJournalDetailDrawer } from '@/containers/Drawers/RecurringJournalDetailDrawer';

export function RecurringJournalsListDrawers() {
  return (
    <>
      <RecurringJournalDetailDrawer name={DRAWERS.RECURRING_JOURNAL_DETAILS} />
    </>
  );
}
