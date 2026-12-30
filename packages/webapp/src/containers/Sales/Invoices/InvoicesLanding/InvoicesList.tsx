import * as FF from 'fp-ts/function';
import React from 'react';
import { InvoicesActionsBar } from './InvoicesActionsBar';
import { InvoicesDataTable } from './InvoicesDataTable';
import { InvoicesListDialogs } from './InvoicesListDialogs';
import { InvoicesListDrawers } from './InvoicesListDrawers';
import { InvoicesListProvider } from './InvoicesListProvider';
import { withInvoiceActions } from './withInvoiceActions';
import { withInvoices } from './withInvoices';
import type { WithInvoiceActionsProps } from './withInvoiceActions';
import type { WithInvoicesProps } from './withInvoices';
import { DashboardPageContent } from '@/components';
import { withAlertActions } from '@/containers/Alert/withAlertActions';
import { transformTableStateToQuery } from '@/utils';

interface InvoicesListProps
  extends Pick<
      WithInvoicesProps,
      'invoicesTableState' | 'invoicesTableStateChanged'
    >,
    WithInvoiceActionsProps {}

function InvoicesListInner({
  invoicesTableState,
  invoicesTableStateChanged,
  resetInvoicesSelectedRows,
}: InvoicesListProps) {
  // The filters and the sorting are kept, so going back to the list shows it
  // the way it was left.
  React.useEffect(
    () => () => resetInvoicesSelectedRows(),
    [resetInvoicesSelectedRows],
  );

  return (
    <InvoicesListProvider
      query={{
        ...transformTableStateToQuery(invoicesTableState),
        group_by_status: true,
      }}
      tableStateChanged={invoicesTableStateChanged}
    >
      <InvoicesActionsBar />
      <InvoicesListDrawers />
      <InvoicesListDialogs />

      <DashboardPageContent>
        <InvoicesDataTable />
      </DashboardPageContent>
    </InvoicesListProvider>
  );
}

export const InvoicesList = FF.pipe(
  InvoicesListInner,
  withAlertActions,
  withInvoiceActions,
  withInvoices(({ invoicesTableState, invoicesTableStateChanged }) => ({
    invoicesTableState,
    invoicesTableStateChanged,
  })),
);
