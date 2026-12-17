import { DialogsName } from '@/constants/dialogs';
import { AttachmentsViewerDialog } from '@/containers/Attachments/AttachmentsViewerDialog';
import { BillBulkDeleteDialog } from '@/containers/Dialogs/Bills/BillBulkDeleteDialog';

export function BillsListDialogs() {
  return (
    <>
      <BillBulkDeleteDialog dialogName={DialogsName.BillBulkDelete} />
      <AttachmentsViewerDialog dialogName={DialogsName.AttachmentsViewer} />
    </>
  );
}
