import * as FF from 'fp-ts/function';
import React from 'react';
import { VendorsCreditNoteActionsBar } from './VendorsCreditNoteActionsBar';
import { VendorsCreditNoteDataTable } from './VendorsCreditNoteDataTable';
import { VendorsCreditNoteListProvider } from './VendorsCreditNoteListProvider';
import { VendorsCreditNotesListDialogs } from './VendorsCreditNotesListDialogs';
import { withVendorsCreditNotes } from './withVendorsCreditNotes';
import { withVendorsCreditNotesActions } from './withVendorsCreditNotesActions';
import type { WithVendorsCreditNotesProps } from './withVendorsCreditNotes';
import { DashboardPageContent } from '@/components';
import { transformTableStateToQuery } from '@/utils';

interface WithVendorsCreditNotesActionsProps {
  resetVendorsCreditNoteSelectedRows: () => void;
}

interface VendorsCreditNotesListProps
  extends Pick<
      WithVendorsCreditNotesProps,
      'vendorsCreditNoteTableState' | 'vendorsCreditNoteTableStateChanged'
    >,
    WithVendorsCreditNotesActionsProps {}

function VendorsCreditNotesListInner({
  vendorsCreditNoteTableState,
  vendorsCreditNoteTableStateChanged,
  resetVendorsCreditNoteSelectedRows,
}: VendorsCreditNotesListProps) {
  // The filters and the sorting are kept, so going back to the list shows it
  // the way it was left.
  React.useEffect(
    () => () => resetVendorsCreditNoteSelectedRows(),
    [resetVendorsCreditNoteSelectedRows],
  );

  return (
    <VendorsCreditNoteListProvider
      query={{
        ...transformTableStateToQuery(vendorsCreditNoteTableState),
        group_by_status: true,
      }}
      tableStateChanged={vendorsCreditNoteTableStateChanged}
    >
      <VendorsCreditNoteActionsBar />
      <VendorsCreditNotesListDialogs />

      <DashboardPageContent>
        <VendorsCreditNoteDataTable />
      </DashboardPageContent>
    </VendorsCreditNoteListProvider>
  );
}

export const VendorsCreditNotesList = FF.pipe(
  VendorsCreditNotesListInner,
  withVendorsCreditNotes(
    ({ vendorsCreditNoteTableState, vendorsCreditNoteTableStateChanged }) => ({
      vendorsCreditNoteTableState,
      vendorsCreditNoteTableStateChanged,
    }),
  ),
  withVendorsCreditNotesActions,
);
