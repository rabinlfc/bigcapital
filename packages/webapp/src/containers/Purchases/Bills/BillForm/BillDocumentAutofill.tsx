import { useCallback } from 'react';
import { useBillFormContext } from './BillFormProvider';
import { getLabAccountsIds } from './labVendorRule';
import { defaultBillEntry, type BillFormValues } from './utils';
import type { DocumentPrefill } from '@/hooks/query/ai-assistant';
import {
  DocumentAutofill,
  pickUntouchedFields,
  transformLinesToEntries,
} from '@/containers/Attachments/DocumentAutofill';

const hasVendor = (values: BillFormValues) => !!values.vendorId;

/**
 * Fills the new bill from its attached document.
 */
export function BillDocumentAutofill() {
  const { vendors, accounts, isNewMode } = useBillFormContext();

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
          referenceNo: prefill.referenceNumber ?? undefined,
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
    />
  );
}
