import React from 'react';
import { PaymentMadeDetailFooter } from './PaymentMadeDetailFooter';
import { PaymentMadeDetailHeader } from './PaymentMadeDetailHeader';
import { usePaymentMadeDetailContext } from './PaymentMadeDetailProvider';
import { PaymentMadeDetailTable } from './PaymentMadeDetailTable';
import { PaymentMadeDetailTableFooter } from './PaymentMadeDetailTableFooter';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Payment made detail tab.
 */
export function PaymentMadeDetailTab() {
  const { paymentMade } = usePaymentMadeDetailContext();

  return (
    <CommercialDocBox>
      <PaymentMadeDetailHeader />
      <PaymentMadeDetailTable />
      <PaymentMadeDetailTableFooter />
      <PaymentMadeDetailFooter />
      <AttachmentsDetails transaction={paymentMade} />
    </CommercialDocBox>
  );
}
