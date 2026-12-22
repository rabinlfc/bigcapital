import { Intent } from '@blueprintjs/core';
import { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './DocumentsUploader.module.scss';
import { AppToaster } from '@/components';
import { MIME_TYPES } from '@/components/Dropzone/mine-types';
import { DEFAULT_MAX_FILE_SIZE } from '@/containers/Attachments/UploadAttachmentsPopoverContent';
import { ImportDropzoneField } from '@/containers/Import/ImportDropzoneFile';
import {
  useAttachmentUploadLimits,
  useUploadAttachments,
} from '@/hooks/query/attachments';
import { formatBytes } from '@/utils/format-bytes';

const ACCEPTED_MIME_TYPES = [
  MIME_TYPES.pdf,
  MIME_TYPES.png,
  MIME_TYPES.jpeg,
  MIME_TYPES.doc,
  MIME_TYPES.docx,
];

/**
 * Documents dropzone, uploads the files once they are dropped or selected.
 */
export function DocumentsUploader() {
  const { data: uploadLimits } = useAttachmentUploadLimits();
  const maxFileSize = uploadLimits?.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;

  const { mutateAsync: uploadDocument } = useUploadAttachments();
  const [isUploading, setIsUploading] = useState(false);

  const handleDrop = async (files: File[]) => {
    if (files.length === 0) return;

    setIsUploading(true);
    let uploadedCount = 0;

    // Uploads one by one to not flood the server with large files.
    for (const file of files) {
      try {
        await uploadDocument({ file });
        uploadedCount++;
      } catch {
        AppToaster.show({
          message: intl.get('documents.upload_failed', { name: file.name }),
          intent: Intent.DANGER,
        });
      }
    }
    setIsUploading(false);

    if (uploadedCount > 0) {
      AppToaster.show({
        message: intl.get('documents.upload_success', { count: uploadedCount }),
        intent: Intent.SUCCESS,
      });
    }
  };

  return (
    <div className={styles.root}>
      <ImportDropzoneField
        value={null}
        uploadIcon={null}
        title={intl.get('documents.upload_title')}
        subtitle={intl.get('documents.upload_subtitle')}
        classNames={{ root: styles.dropzone }}
        dropzoneProps={{
          onDrop: handleDrop,
          loading: isUploading,
          maxSize: maxFileSize,
          accept: ACCEPTED_MIME_TYPES,
        }}
      />
      <div className={styles.hint}>
        PDF, PNG, JPG, DOC, DOCX · {formatBytes(maxFileSize)}
      </div>
    </div>
  );
}
