import { SegmentedControl } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import { useCallback, useState } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { AttachDocumentDialog } from './AttachDocumentDialog';
import { DocumentsActionsMenu, useDocumentsColumns } from './components';
import styles from './DocumentsTable.module.scss';
import type { AttachTarget } from './AttachDocumentDialog';
import type { DocumentsTableActions } from './components';
import type { WithAlertActionsProps } from '@/containers/Alert/withAlertActions';
import type { PrefilledAttachmentsState } from '@/containers/Attachments/usePrefilledAttachments';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { TableQuery } from '@/store/store.types';
import type { UploadedDocument } from '@bigcapital/sdk-ts';
import { createDashboardListTable } from '@/components/Datatable/DashboardListTable';
import { DialogsName } from '@/constants/dialogs';
import { TABLES } from '@/constants/tables';
import { withAlertActions } from '@/containers/Alert/withAlertActions';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useDocuments } from '@/hooks/query/attachments';

const Table = createDashboardListTable<UploadedDocument, DocumentsTableActions>(
  {
    tableName: TABLES.DOCUMENTS,
    rowName: 'document',
    identifierColumn: 'name',
    smallScreenColumns: { name: 215, created_at: 100, row_menu: 36 },
    ActionsMenu: DocumentsActionsMenu,
  },
);

interface DocumentsTableProps
  extends Pick<WithAlertActionsProps, 'openAlert'>,
    Pick<WithDialogActionsProps, 'openDialog'> {}

/**
 * Uploaded documents table.
 */
function DocumentsTableInner({ openAlert, openDialog }: DocumentsTableProps) {
  const history = useHistory();
  // The documents attached to a transaction are archived, hidden by default.
  const [isArchived, setIsArchived] = useState(false);
  const [tableQuery, setTableQuery] = useState<Partial<TableQuery>>({
    pageIndex: 0,
    pageSize: 20,
  });
  const {
    data: documents,
    isLoading,
    isFetching,
    isError,
  } = useDocuments({
    page: (tableQuery.pageIndex ?? 0) + 1,
    pageSize: tableQuery.pageSize,
    archived: isArchived,
  });

  const handleViewChange = (view: string) => {
    setIsArchived(view === 'archived');
    setTableQuery((current) => ({ ...current, pageIndex: 0 }));
  };
  const emptyMessage = isArchived
    ? 'documents.empty_archived'
    : 'documents.empty_active';

  // Opens the new transaction form with the document attached to it.
  const handleCreate = useCallback(
    (document: UploadedDocument, path: string) => {
      const { key, size, originName, mimeType } = document;
      const state: PrefilledAttachmentsState = {
        attachments: [{ key, size, originName, mimeType }],
      };
      history.push(path, state);
    },
    [history],
  );
  // The document being attached to an existing transaction.
  const [attaching, setAttaching] = useState<{
    document: UploadedDocument;
    target: AttachTarget;
  } | null>(null);

  const handleAttach = useCallback(
    (document: UploadedDocument, target: AttachTarget) =>
      setAttaching({ document, target }),
    [],
  );
  const handleViewDetails = (document: UploadedDocument) => {
    openDialog(DialogsName.AttachmentsViewer, {
      title: document.originName,
      attachments: [document],
    });
  };
  const handleDelete = (document: UploadedDocument) => {
    openAlert('document-delete', { documentKey: document.key });
  };
  const columns = useDocumentsColumns({
    onCreate: handleCreate,
    onAttach: handleAttach,
  });

  return (
    <>
      <div className={styles.views}>
        <SegmentedControl
          size="small"
          aria-label={intl.get('documents.views')}
          value={isArchived ? 'archived' : 'active'}
          onValueChange={handleViewChange}
          options={[
            { value: 'active', label: intl.get('documents.active') },
            { value: 'archived', label: intl.get('documents.archived') },
          ]}
        />
      </div>
      <Table
        columns={columns}
        data={documents?.data}
        total={documents?.pagination.total}
        loading={isLoading}
        fetching={isFetching}
        compact={false}
        query={tableQuery}
        setQuery={(query) =>
          setTableQuery((current) => ({ ...current, ...query }))
        }
        emptyMessage={intl.get(
          isError ? 'documents.load_failed' : emptyMessage,
        )}
        actions={{
          onViewDetails: handleViewDetails,
          onCreate: handleCreate,
          onAttach: handleAttach,
          onDelete: handleDelete,
        }}
      />
      {attaching && (
        <AttachDocumentDialog
          {...attaching}
          onClose={() => setAttaching(null)}
        />
      )}
    </>
  );
}

export const DocumentsTable = FF.pipe(
  DocumentsTableInner,
  withAlertActions,
  withDialogActions,
);
