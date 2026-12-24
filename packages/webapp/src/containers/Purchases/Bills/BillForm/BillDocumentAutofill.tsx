import { useCallback } from 'react';
import { useBillFormContext } from './BillFormProvider';
import { getLabAccountsIds } from './labVendorRule';
import { defaultBillEntry, useBillTotal, type BillFormValues } from './utils';
import type { DocumentPrefill } from '@/hooks/query/ai-assistant';
import {
  DocumentAutofill,
  type DocumentAutofillContact,
  pickUntouchedFields,
  transformLinesToEntries,
} from '@/containers/Attachments/DocumentAutofill';

const hasVendor = (values: BillFormValues) => !!values.vendorId;

const getVendorValues = ({
  id,
  currencyCode,
}: DocumentAutofillContact): Partial<BillFormValues> => ({
  vendorId: id,
  ...(currencyCode && { currencyCode }),
});

/**
 * Fills the new bill from its attached document.
 */
export function BillDocumentAutofill() {
  const { vendors, accounts, isNewMode, setDocumentTotal } =
    useBillFormContext();
  const total = useBillTotal();

  const getValues = useCallback(
    (
      prefill: DocumentPrefill,
      values: BillFormValues,
      initialValues: BillFormValues,
    ): Partial<BillFormValues> => {
      const vendor = vendors.find(({ id }) => id === prefill.contactId);
      const fields = pickUntouchedFields<BillFormValues>(
        {
          vendorId: vendor?.id,
          billNumber: prefill.documentNumber ?? undefined,
          // The number of the document is the reference, other numbers such as
          // the purchase order are used only without it.
          referenceNo:
            prefill.documentNumber ?? prefill.referenceNumber ?? undefined,
          billDate: prefill.issueDate ?? undefined,
          dueDate: prefill.dueDate ?? undefined,
        },
        values,
        initialValues,
      );
      const entries = transformLinesToEntries(
        prefill.lines,
        values.entries,
        defaultBillEntry,
        'costAccountId',
        getLabAccountsIds(
          fields.vendorId ?? values.vendorId,
          vendors,
          accounts,
        ),
      );
      return {
        ...fields,
        ...(fields.vendorId &&
          vendor?.currencyCode && { currencyCode: vendor.currencyCode }),
        ...(entries && { entries }),
      };
    },
    [vendors, accounts],
  );

  if (!isNewMode) return null;

  return (
    <DocumentAutofill<BillFormValues>
      type={'bill'}
      getValues={getValues}
      hasContact={hasVendor}
      contacts={vendors}
      getContactValues={getVendorValues}
      total={total}
      onTotalChange={setDocumentTotal}
    />
  );
}
