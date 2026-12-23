import { DRAWERS } from '@/constants/drawers';
import { ReceiptSendMailDrawer } from '@/containers/Sales/Receipts/ReceiptSendMailDrawer';

export function ReceiptsListDrawers() {
  return (
    <>
      <ReceiptSendMailDrawer name={DRAWERS.RECEIPT_SEND_MAIL} />
    </>
  );
}
