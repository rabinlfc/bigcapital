import { Alert, Intent } from '@blueprintjs/core';
import { WarningSignIcon } from '@blueprintjs/icons/next';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { DuplicateBillsList, getDuplicateBillsQuery } from './DuplicateBills';
import type { BillFormValues } from './utils';
import type { DuplicateBill } from '@bigcapital/sdk-ts';
import { AppToaster } from '@/components';
import { useFindDuplicateBills } from '@/hooks/query';

interface PendingConfirmation {
  bills: DuplicateBill[];
  resolve: (isConfirmed: boolean) => void;
}

/**
 * Ask before saving a bill that may already be recorded.
 */
export function useConfirmDuplicateBills() {
  const { mutateAsync: findDuplicates } = useFindDuplicateBills();
  const [pending, setPending] = useState<PendingConfirmation>();

  /**
   * Resolves to whether the bill should be saved.
   */
  async function confirmDuplicates(values: BillFormValues): Promise<boolean> {
    let bills: DuplicateBill[];
    try {
      bills = await findDuplicates(getDuplicateBillsQuery(values));
    } catch {
      // Recording a bill shouldn't depend on this check, but nobody should think it passed.
      AppToaster.show({
        message: intl.get('bill_duplicates.check_failed'),
        intent: Intent.WARNING,
      });
      return true;
    }
    // The server refuses a repeated bill number, so there is no choice to offer.
    const isRefused = bills.some(
      ({ billNumber }) => billNumber && billNumber === values.billNumber,
    );
    if (!bills.length || isRefused) return true;

    return new Promise((resolve) => setPending({ bills, resolve }));
  }

  /**
   * Passes the answer on to the form and closes the question.
   */
  function answer(isConfirmed: boolean) {
    pending?.resolve(isConfirmed);
    setPending(undefined);
  }

  const duplicatesAlert = (
    <Alert
      isOpen={!!pending}
      intent={Intent.WARNING}
      icon={<WarningSignIcon />}
      confirmButtonText={intl.get('bill_duplicates.save')}
      cancelButtonText={intl.get('bill_duplicates.review')}
      onConfirm={() => answer(true)}
      onCancel={() => answer(false)}
      canEscapeKeyCancel
    >
      {pending && (
        <>
          <p>
            {intl.get('bill_duplicates.title', { count: pending.bills.length })}
          </p>
          <DuplicateBillsList bills={pending.bills} />
        </>
      )}
    </Alert>
  );
  return { confirmDuplicates, duplicatesAlert };
}
