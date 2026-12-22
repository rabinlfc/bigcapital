import { Callout, Intent } from '@blueprintjs/core';
import { FastField, useFormikContext } from 'formik';
import { useEffect } from 'react';
import intl from 'react-intl-universal';
import { useBillFormContext } from './BillFormProvider';
import { useBillAllowedAccountsIds } from './labVendorRule';
import { entriesFieldShouldUpdate } from './utils';
import type { ItemEntry } from '@/interfaces/ItemEntries';
import { Features } from '@/constants';
import { ItemsEntriesTable } from '@/containers/Entries/ItemsEntriesTable';
import { ITEM_TYPE } from '@/containers/Entries/utils';
import { useFeatureCan } from '@/hooks/state';

type EntriesFieldRenderProps = {
  form: {
    values: { currencyCode: string };
    setFieldValue: (field: string, value: unknown) => void;
  };
  field: { value: ItemEntry[] | undefined };
  meta: { error?: unknown; touched?: boolean };
};

/**
 * Bill form body.
 */
export function BillFormBody() {
  const { items, taxRates } = useBillFormContext();
  const { validateForm } = useFormikContext();
  const allowedAccountsIds = useBillAllowedAccountsIds();
  const allowedAccountsKey = allowedAccountsIds?.join();

  // Selecting a vendor sets multiple fields at once, so the validation may run
  // with the previous vendor. Re-validates the lines once the rule changes.
  useEffect(() => {
    validateForm();
  }, [allowedAccountsKey, validateForm]);

  const { featureCan } = useFeatureCan();
  const isLandedCostEnabled = featureCan(Features.LandedCost);

  return (
    <>
      {allowedAccountsIds && (
        <Callout compact intent={Intent.PRIMARY} style={{ marginBottom: 12 }}>
          {intl.get('bill.lab_vendor_accounts')}
        </Callout>
      )}
      <FastField
        name={'entries'}
        items={items}
        allowedAccountsIds={allowedAccountsIds}
        shouldUpdate={entriesFieldShouldUpdate}
      >
        {({ form, field, meta }: EntriesFieldRenderProps) => (
          <ItemsEntriesTable
            value={field.value}
            onChange={(entries: ItemEntry[]) => {
              form.setFieldValue('entries', entries);
            }}
            items={items}
            errors={meta.error}
            linesNumber={4}
            currencyCode={form.values.currencyCode}
            itemType={ITEM_TYPE.PURCHASABLE}
            accountField={'costAccountId'}
            allowedAccountsIds={allowedAccountsIds}
            taxRates={taxRates}
            landedCost={isLandedCostEnabled}
            batchMode="purchase"
          />
        )}
      </FastField>
    </>
  );
}
