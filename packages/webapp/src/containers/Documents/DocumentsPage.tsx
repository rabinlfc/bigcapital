import { DocumentsTable } from './DocumentsTable';
import { DocumentsUploader } from './DocumentsUploader';
import { Can, DashboardInsider, DashboardPageContent } from '@/components';
import { AbilitySubject, AttachmentAction } from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import { AttachmentsViewerDialog } from '@/containers/Attachments/AttachmentsViewerDialog';

/**
 * Uploads documents and lists the uploaded ones to create transactions from.
 */
export function DocumentsPage() {
  return (
    <DashboardInsider name={'documents'}>
      <DashboardPageContent>
        <Can I={AttachmentAction.Create} a={AbilitySubject.Attachment}>
          <DocumentsUploader />
        </Can>
        <DocumentsTable />
      </DashboardPageContent>

      <AttachmentsViewerDialog dialogName={DialogsName.AttachmentsViewer} />
    </DashboardInsider>
  );
}
