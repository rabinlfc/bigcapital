import { Button } from '@blueprintjs/core';
import { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './AttachmentsList.module.scss';
import {
  AttachmentThumbnail,
  AttachmentsViewer,
  type ViewerAttachment,
} from './AttachmentsViewerDialog';
import { CommercialDocFooter } from '@/components';

interface AttachmentsListProps {
  attachments: ViewerAttachment[];
  onView: (key: string) => void;
}

/**
 * The attachments with their thumbnails.
 */
export function AttachmentsList({ attachments, onView }: AttachmentsListProps) {
  return (
    <div className={styles.documents}>
      {attachments.map((attachment) => {
        const name = attachment.originName || attachment.key;
        const handleView = () => onView(attachment.key);
        return (
          <div key={attachment.key} className={styles.document}>
            <AttachmentThumbnail attachment={attachment} onClick={handleView} />
            <span className={styles.documentName} title={name}>
              {name}
            </span>
            <Button
              small
              minimal
              icon={'eye-open'}
              title={'Preview'}
              aria-label={`Preview ${name}`}
              onClick={handleView}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * The attachments section of a transaction details drawer, a click on a
 * thumbnail opens the full view.
 */
export function AttachmentsDetails({
  transaction,
}: {
  transaction: object | undefined;
}) {
  const [viewedKey, setViewedKey] = useState<string | null>(null);

  // The API returns the attachments, but the SDK doesn't type them everywhere.
  const { attachments } = (transaction ?? {}) as {
    attachments?: ViewerAttachment[];
  };

  if (!attachments?.length) return null;

  return (
    <CommercialDocFooter>
      <div className={styles.title}>{intl.get('attachments')}</div>
      <AttachmentsList attachments={attachments} onView={setViewedKey} />
      <AttachmentsViewer
        isOpen={viewedKey !== null}
        onClose={() => setViewedKey(null)}
        attachments={attachments}
        initialKey={viewedKey}
      />
    </CommercialDocFooter>
  );
}
