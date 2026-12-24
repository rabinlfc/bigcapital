import { useFormikContext } from 'formik';
import React from 'react';
import intl from 'react-intl-universal';
import { BillFormHeaderFields } from './BillFormHeaderFields';
import { useBillFormContext } from './BillFormProvider';
import {
  useBillTotal,
  useBillTotalFormatted,
  type BillFormValues,
} from './utils';
import { PageForm, PageFormBigNumber } from '@/components';
import { getTotalDifference } from '@/containers/Attachments/DocumentAutofill';
import { formattedAmount } from '@/utils';

/**
 * Fill form header.
 */
export function BillFormHeader() {
  return (
    <PageForm.Header>
      <BillFormHeaderFields />
      <BillFormBigTotal />
    </PageForm.Header>
  );
}

/**
 * The due amount, compared to the total of the document the bill is filled from.
 */
function BillFormBigTotal() {
  const total = useBillTotal();
  const totalFormatted = useBillTotalFormatted();
  const { documentTotal } = useBillFormContext();
  const { values } = useFormikContext<BillFormValues>();

  if (documentTotal === null) {
    return (
      <PageFormBigNumber
        label={intl.get('due_amount')}
        amount={totalFormatted}
      />
    );
  }
  const difference = getTotalDifference(total, documentTotal);

  return (
    <PageFormBigNumber
      label={intl.get('due_amount')}
      amount={totalFormatted}
      intent={difference === 0 ? 'success' : 'danger'}
    >
      <div>
        {intl.get('bill_amount')}:{' '}
        {formattedAmount(documentTotal, values.currencyCode)}
      </div>
      {difference !== 0 && (
        <div style={{ color: 'var(--color-danger)' }}>
          {intl.get('bill.document_difference')}:{' '}
          {formattedAmount(difference, values.currencyCode)}
        </div>
      )}
    </PageFormBigNumber>
  );
}
