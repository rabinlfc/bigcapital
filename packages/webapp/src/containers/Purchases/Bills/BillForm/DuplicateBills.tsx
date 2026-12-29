import { Callout, Intent } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { useDebounce } from 'react-use';
import { useBillFormContext } from './BillFormProvider';
import { getBillTotal, type BillFormValues } from './utils';
import type { DuplicateBill, DuplicateBillsQuery } from '@bigcapital/sdk-ts';
import { Box, ButtonLink } from '@/components';
import { AbilitySubject, BillAction } from '@/constants/abilityOption';
import { DRAWERS } from '@/constants/drawers';
import {
  withDrawerActions,
  type WithDrawerActionsProps,
} from '@/containers/Drawer/withDrawerActions';
import { useAbilityContext } from '@/hooks';
import { useDuplicateBills } from '@/hooks/query';

const TYPING_DELAY = 400;

const FIELD_LABELS: Record<DuplicateBill['matchedFields'][number], string> = {
  billNumber: 'bill_number',
  referenceNo: 'reference',
  billDate: 'bill_date',
  amount: 'total',
};

/**
 * Picks the form values that a bill is recognized by.
 */
export function getDuplicateBillsQuery(
  values: BillFormValues,
): DuplicateBillsQuery {
  return {
    vendorId: Number(values.vendorId),
    billDate: values.billDate,
    billNumber: values.billNumber,
    referenceNo: values.referenceNo,
    amount: getBillTotal(values),
  };
}

/**
 * Warn about possible duplicates while a new bill is being filled in.
 */
export function DuplicateBillsCallout() {
  const { isNewMode } = useBillFormContext();
  const { values } = useFormikContext<BillFormValues>();
  const current = getDuplicateBillsQuery(values);
  const [query, setQuery] = useState(current);
  useDebounce(() => setQuery(current), TYPING_DELAY, Object.values(current));

  const enabled = isNewMode && query.vendorId > 0;
  const { data: bills } = useDuplicateBills(query, { enabled });

  if (!enabled || !bills?.length) return null;

  return (
    <Box p="18px 32px 0">
      <Callout
        intent={Intent.WARNING}
        title={intl.get('bill_duplicates.title', { count: bills.length })}
        role="status"
        data-testId="duplicate-bills"
      >
        <DuplicateBillsList bills={bills} linked />
      </Callout>
    </Box>
  );
}

interface DuplicateBillsListProps {
  bills: DuplicateBill[];
  /** Whether each bill opens its details. */
  linked?: boolean;
}

/**
 * List the bills with what they have in common with the new one.
 */
export function DuplicateBillsList({ bills, linked }: DuplicateBillsListProps) {
  const ability = useAbilityContext();
  const canOpen = linked && ability.can(BillAction.View, AbilitySubject.Bill);

  return (
    <ul style={{ margin: 0, paddingInlineStart: 18 }}>
      {bills.map((bill) => {
        const name = bill.billNumber
          ? intl.get('bill_duplicates.bill', { number: bill.billNumber })
          : intl.get('bill_duplicates.unnumbered');

        return (
          <li key={bill.id}>
            {canOpen ? <BillLink billId={bill.id}>{name}</BillLink> : name}
            {` · ${bill.formattedBillDate} · ${bill.totalFormatted} · `}
            {intl.get('bill_duplicates.same_fields', {
              fields: bill.matchedFields
                .map((field) => intl.get(FIELD_LABELS[field]))
                .join(', '),
            })}
          </li>
        );
      })}
    </ul>
  );
}

interface BillLinkProps extends WithDrawerActionsProps {
  billId: number;
  children: string;
}

/**
 * Open the details of a bill over the form.
 */
const BillLink = withDrawerActions(function BillLink({
  billId,
  children,
  openDrawer,
}: BillLinkProps) {
  return (
    <ButtonLink
      type="button"
      onClick={() => openDrawer(DRAWERS.BILL_DETAILS, { billId })}
    >
      {children}
    </ButtonLink>
  );
});
