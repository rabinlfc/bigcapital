import { useCallback } from 'react';
import { useInvoiceFormContext } from './InvoiceFormProvider';
import { defaultInvoiceEntry, type InvoiceFormValues } from './utils';
import type { DocumentPrefill } from '@/hooks/query/ai-assistant';
import {
  DocumentAutofill,
  pickUntouchedFields,
  transformLinesToEntries,
} from '@/containers/Attachments/DocumentAutofill';

const hasCustomer = (values: InvoiceFormValues) => !!values.customerId;

/**
 * Fills the new invoice from its attached document.
 */
export function InvoiceDocumentAutofill() {
  const { customers, isNewMode } = useInvoiceFormContext();

  const getValues = useCallback(
    (
      prefill: DocumentPrefill,
      values: InvoiceFormValues,
      initialValues: InvoiceFormValues,
    ): Partial<InvoiceFormValues> => {
      const customer = customers.find(({ id }) => id === prefill.contactId);
      const fields = pickUntouchedFields<InvoiceFormValues>(
        {
          customerId: customer?.id,
          invoiceNo: prefill.documentNumber ?? undefined,
          referenceNo: prefill.referenceNumber ?? undefined,
          invoiceDate: prefill.issueDate ?? undefined,
          dueDate: prefill.dueDate ?? undefined,
        },
        values,
        initialValues,
      );
      const entries = transformLinesToEntries(
        prefill.lines,
        values.entries,
        defaultInvoiceEntry,
        'sellAccountId',
      );
      return {
        ...fields,
        // The printed number replaces the next auto-incremented one.
        ...(fields.invoiceNo && { invoiceNoManually: fields.invoiceNo }),
        // The printed rates are already in the currency of the customer, so
        // they aren't converted as they are on selecting a customer.
        ...(fields.customerId &&
          customer?.currencyCode && { currencyCode: customer.currencyCode }),
        ...(entries && { entries }),
      };
    },
    [customers],
  );

  if (!isNewMode) return null;

  return (
    <DocumentAutofill<InvoiceFormValues>
      type={'invoice'}
      getValues={getValues}
      hasContact={hasCustomer}
    />
  );
}
