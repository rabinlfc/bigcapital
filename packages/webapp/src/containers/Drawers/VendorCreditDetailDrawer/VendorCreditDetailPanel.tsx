import { VendorCreditDetailDrawerFooter } from './VendorCreditDetailDrawerFooter';
import { useVendorCreditDetailDrawerContext } from './VendorCreditDetailDrawerProvider';
import { VendorCreditDetailFooter } from './VendorCreditDetailFooter';
import { VendorCreditDetailHeader } from './VendorCreditDetailHeader';
import { VendorCreditDetailTable } from './VendorCreditDetailTable';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Vendor credit details panel.
 * @returns {React.JSX}
 */
export function VendorCreditDetailPanel() {
  const { vendorCredit } = useVendorCreditDetailDrawerContext();

  return (
    <CommercialDocBox>
      <VendorCreditDetailHeader />
      <VendorCreditDetailTable />
      <VendorCreditDetailDrawerFooter />
      <VendorCreditDetailFooter />
      <AttachmentsDetails transaction={vendorCredit} />
    </CommercialDocBox>
  );
}
