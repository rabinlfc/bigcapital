import { DRAWERS } from '@/constants/drawers';
import { PaymentReceivedSendMailDrawer } from '@/containers/Sales/PaymentsReceived/PaymentReceivedMailDrawer';

export function PaymentsReceivedListDrawers() {
  return (
    <>
      <PaymentReceivedSendMailDrawer
        name={DRAWERS.PAYMENT_RECEIVED_SEND_MAIL}
      />
    </>
  );
}
