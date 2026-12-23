import { DRAWERS } from '@/constants/drawers';
import { CreditNoteSendMailDrawer } from '@/containers/Sales/CreditNotes/CreditNoteSendMailDrawer';

export function CreditNotesListDrawers() {
  return (
    <>
      <CreditNoteSendMailDrawer name={DRAWERS.CREDIT_NOTE_SEND_MAIL} />
    </>
  );
}
