import * as FF from 'fp-ts/function';
import React, { useEffect } from 'react';
import { BillsActionsBar } from './BillsActionsBar';
import { BillsListDialogs } from './BillsListDialogs';
import { BillsListProvider } from './BillsListProvider';
import { BillsTable } from './BillsTable';
import { withBills } from './withBills';
import { withBillsActions } from './withBillsActions';
import type { WithBillsProps } from './withBills';
import { DashboardPageContent } from '@/components';
import { transformTableStateToQuery } from '@/utils';

interface WithBillsActionsProps {
  resetBillsSelectedRows: () => void;
}

interface BillsListProps
  extends Pick<WithBillsProps, 'billsTableState' | 'billsTableStateChanged'>,
    WithBillsActionsProps {}

function BillsListInner({
  billsTableState,
  billsTableStateChanged,
  resetBillsSelectedRows,
}: BillsListProps) {
  // The filters and the sorting are kept, so going back to the list shows it
  // the way it was left.
  useEffect(() => () => resetBillsSelectedRows(), [resetBillsSelectedRows]);

  return (
    <BillsListProvider
      query={{
        ...transformTableStateToQuery(billsTableState),
        group_by_status: true,
      }}
      tableStateChanged={billsTableStateChanged}
    >
      <BillsActionsBar />
      <BillsListDialogs />

      <DashboardPageContent>
        <BillsTable />
      </DashboardPageContent>
    </BillsListProvider>
  );
}

export const BillsList = FF.pipe(
  BillsListInner,
  withBillsActions,
  withBills(({ billsTableState, billsTableStateChanged }) => ({
    billsTableState,
    billsTableStateChanged,
  })),
);
