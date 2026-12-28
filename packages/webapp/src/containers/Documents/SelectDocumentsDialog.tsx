import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogFooter,
  HTMLTable,
  Intent,
  Spinner,
} from '@blueprintjs/core';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { documentCategory } from './documentDetails';
import type { AttachmentDocument } from '@bigcapital/sdk-ts';
import { EmptyStatus } from '@/components';
import { Pagination } from '@/components/Datatable/Pagination';
import { ViewAttachmentButton } from '@/containers/Attachments/ViewAttachmentButton';
import { useDateInputFormatter } from '@/hooks';
import { useAttachments } from '@/hooks/query/attachments';

interface SelectDocumentsDialogProps {
  /** Keys of the documents that are attached already. */
  attachedKeys: string[];
  onSelect: (documents: AttachmentDocument[]) => void;
  onClose: () => void;
}

/**
 * Pick files that were uploaded before, keeping the selection across pages.
 */
export function SelectDocumentsDialog({
  attachedKeys,
  onSelect,
  onClose,
}: SelectDocumentsDialogProps) {
  const [{ page, pageSize }, setPage] = useState({ page: 1, pageSize: 20 });
  const [selected, setSelected] = useState<AttachmentDocument[]>([]);
  const { data, isError, refetch } = useAttachments(page, pageSize);
  const { formatDate } = useDateInputFormatter();

  /**
   * Add the document to the selection, or take it out.
   */
  function toggle(document: AttachmentDocument) {
    const others = selected.filter(({ key }) => key !== document.key);
    setSelected(
      others.length < selected.length ? others : [...selected, document],
    );
  }

  /**
   * Hand over the selected documents and close the list.
   */
  function attach() {
    onSelect(selected);
    onClose();
  }

  return (
    <Dialog
      isOpen
      title={intl.get('attachments.choose_from_documents')}
      onClose={onClose}
      style={{ width: 760 }}
    >
      <DialogBody>
        {isError ? (
          <EmptyStatus
            title={intl.get('documents.list_error')}
            action={
              <Button
                onClick={() => refetch()}
                text={intl.get('report.retry')}
              />
            }
          />
        ) : !data ? (
          <Spinner size={32} />
        ) : !data.total ? (
          <EmptyStatus title={intl.get('documents.empty')} />
        ) : (
          <>
            <HTMLTable compact style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>{intl.get('name')}</th>
                  <th>{intl.get('documents.category')}</th>
                  <th>{intl.get('documents.upload_date')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.documents.map((document) => {
                  const isAttached = attachedKeys.includes(document.key);
                  return (
                    <tr key={document.key}>
                      <td style={{ overflowWrap: 'anywhere' }}>
                        <Checkbox
                          style={{ marginBottom: 0 }}
                          checked={
                            isAttached ||
                            selected.some(({ key }) => key === document.key)
                          }
                          disabled={isAttached}
                          onChange={() => toggle(document)}
                          labelElement={<bdi>{document.originName}</bdi>}
                        />
                      </td>
                      <td>
                        {isAttached
                          ? intl.get('attachments.already_attached')
                          : documentCategory(document)}
                      </td>
                      <td>{formatDate(document.createdAt)}</td>
                      <td>
                        <ViewAttachmentButton file={document} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </HTMLTable>
            <Pagination
              currentPage={page}
              size={pageSize}
              total={data.total}
              onPageChange={setPage}
              onPageSizeChange={setPage}
            />
          </>
        )}
      </DialogBody>
      <DialogFooter
        actions={
          <>
            <Button onClick={onClose} text={intl.get('cancel')} />
            <Button
              intent={Intent.PRIMARY}
              disabled={!selected.length}
              onClick={attach}
              text={intl.get('attachments.attach_selected', {
                count: selected.length,
              })}
            />
          </>
        }
      />
    </Dialog>
  );
}
