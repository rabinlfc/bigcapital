import styled from 'styled-components';
import { PaymentReceiveDetailFooter } from './PaymentReceiveDetailFooter';
import { PaymentReceiveDetailHeader } from './PaymentReceiveDetailHeader';
import { usePaymentReceiveDetailContext } from './PaymentReceiveDetailProvider';
import { PaymentReceiveDetailTable } from './PaymentReceiveDetailTable';
import { PaymentReceiveDetailTableFooter } from './PaymentReceiveDetailTableFooter';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Payment receive - overview panel.
 */
export function PaymentReceiveDetailTab() {
  const { paymentReceive } = usePaymentReceiveDetailContext();

  return (
    <PaymentReceiveDetailsTabPanelRoot>
      <CommercialDocBox>
        <PaymentReceiveDetailHeader />
        <PaymentReceiveDetailTable />
        <PaymentReceiveDetailTableFooter />
        <PaymentReceiveDetailFooter />
        <AttachmentsDetails transaction={paymentReceive} />
      </CommercialDocBox>
    </PaymentReceiveDetailsTabPanelRoot>
  );
}

const PaymentReceiveDetailsTabPanelRoot = styled.div``;
