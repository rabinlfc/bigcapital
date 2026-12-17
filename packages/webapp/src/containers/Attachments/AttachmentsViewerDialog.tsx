import {
  AnchorButton,
  Button,
  Classes,
  Dialog,
  Icon as BlueprintIcon,
  NonIdealState,
  Spinner,
} from '@blueprintjs/core';
import clsx from 'classnames';
import * as FF from 'fp-ts/function';
import { useEffect, useState } from 'react';
import intl from 'react-intl-universal';
import styles from './AttachmentsViewerDialog.module.scss';
import type { DialogBaseProps } from '@/components/DialogReduxConnect';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import withDialogRedux from '@/components/DialogReduxConnect';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useAttachmentPresignedUrl } from '@/hooks/query/attachments';
import { formatBytes } from '@/utils/format-bytes';

export interface ViewerAttachment {
  key: string;
  originName?: string;
  mimeType?: string;
  size?: number;
}

export interface AttachmentsViewerDialogPayload {
  title?: string;
  attachments: ViewerAttachment[];
}

interface AttachmentsViewerDialogProps
  extends WithDialogActionsProps,
    DialogBaseProps {
  dialogName: string;
}

type PreviewKind = 'image' | 'pdf' | 'other';

function getPreviewKind(attachment: ViewerAttachment): PreviewKind {
  const mimeType = attachment.mimeType ?? '';
  const name = (attachment.originName ?? attachment.key).toLowerCase();

  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/.test(name)) {
    return 'image';
  }
  if (mimeType === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  return 'other';
}

function getFileIcon(kind: PreviewKind) {
  if (kind === 'image') return 'media';
  if (kind === 'pdf') return 'document';
  return 'paperclip';
}

/**
 * Previews the given attachments, images inline and PDFs embedded.
 * Other file types can be opened in a new tab.
 */
function AttachmentsViewerDialogInner({
  dialogName,
  isOpen,
  payload,
  closeDialog,
}: AttachmentsViewerDialogProps) {
  const { title, attachments = [] } = (payload ??
    {}) as Partial<AttachmentsViewerDialogPayload>;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Selects the first attachment whenever the dialog opens with new files.
  useEffect(() => {
    if (isOpen) {
      setSelectedKey(attachments[0]?.key ?? null);
    }
  }, [isOpen, attachments]);

  const selected =
    attachments.find((attachment) => attachment.key === selectedKey) ?? null;
  const hasMultiple = attachments.length > 1;

  const handleClose = () => closeDialog(dialogName);

  return (
    <Dialog
      title={title ?? intl.get('attachment')}
      isOpen={isOpen}
      onClose={handleClose}
      className={styles.dialog}
    >
      <div className={clsx(Classes.DIALOG_BODY, styles.body)}>
        {hasMultiple && (
          <ul className={styles.list} role="listbox">
            {attachments.map((attachment) => {
              const kind = getPreviewKind(attachment);
              const isActive = attachment.key === selectedKey;
              return (
                <li key={attachment.key}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={clsx(styles.listItem, {
                      [styles.listItemActive]: isActive,
                    })}
                    onClick={() => setSelectedKey(attachment.key)}
                  >
                    <BlueprintIcon icon={getFileIcon(kind)} size={14} />
                    <span className={styles.listItemText}>
                      <span className={styles.fileName}>
                        {attachment.originName ?? attachment.key}
                      </span>
                      {attachment.size ? (
                        <span className={styles.fileSize}>
                          {formatBytes(attachment.size)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <div className={styles.preview}>
          {selected ? (
            <AttachmentPreview attachment={selected} enabled={!!isOpen} />
          ) : (
            <NonIdealState icon="paperclip" title="No attachments" />
          )}
        </div>
      </div>

      <div className={Classes.DIALOG_FOOTER}>
        <div className={Classes.DIALOG_FOOTER_ACTIONS}>
          {selected && <OpenInNewTabButton attachment={selected} />}
          <Button onClick={handleClose}>{intl.get('close')}</Button>
        </div>
      </div>
    </Dialog>
  );
}

function AttachmentPreview({
  attachment,
  enabled,
}: {
  attachment: ViewerAttachment;
  enabled: boolean;
}) {
  const kind = getPreviewKind(attachment);
  // PDFs and images are rendered in place, other files are only downloaded.
  const { data, isLoading, isError } = useAttachmentPresignedUrl(
    attachment.key,
    { enabled, inline: kind !== 'other' },
  );
  const url = data?.presignedUrl;

  if (isLoading) {
    return <Spinner size={30} />;
  }
  if (isError || !url) {
    return (
      <NonIdealState
        icon="error"
        title="Couldn't load the attachment"
        description="Try again, or open it in a new tab."
      />
    );
  }
  if (kind === 'image') {
    return (
      <img
        className={styles.image}
        src={url}
        alt={attachment.originName ?? ''}
      />
    );
  }
  if (kind === 'pdf') {
    return (
      <iframe
        className={styles.frame}
        src={url}
        title={attachment.originName ?? 'Attachment'}
      />
    );
  }
  return (
    <NonIdealState
      icon={getFileIcon(kind)}
      title={attachment.originName ?? attachment.key}
      description="This file type can't be previewed here."
      action={
        <AnchorButton href={url} target="_blank" rel="noopener noreferrer">
          Open file
        </AnchorButton>
      }
    />
  );
}

function OpenInNewTabButton({ attachment }: { attachment: ViewerAttachment }) {
  // Shares the preview's url, so a PDF or image opens in the browser's viewer.
  const { data } = useAttachmentPresignedUrl(attachment.key, {
    inline: getPreviewKind(attachment) !== 'other',
  });
  return (
    <AnchorButton
      icon="share"
      href={data?.presignedUrl}
      target="_blank"
      rel="noopener noreferrer"
      disabled={!data?.presignedUrl}
    >
      Open in new tab
    </AnchorButton>
  );
}

export const AttachmentsViewerDialog = FF.pipe(
  AttachmentsViewerDialogInner,
  withDialogActions,
  withDialogRedux(),
);
