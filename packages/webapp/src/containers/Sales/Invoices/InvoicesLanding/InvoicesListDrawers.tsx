import { DRAWERS } from '@/constants/drawers';
import { InvoiceSendMailDrawer } from '@/containers/Sales/Invoices/InvoiceSendMailDrawer/InvoiceSendMailDrawer';

export function InvoicesListDrawers() {
  return (
    <>
      <InvoiceSendMailDrawer name={DRAWERS.INVOICE_SEND_MAIL} />
    </>
  );
}
