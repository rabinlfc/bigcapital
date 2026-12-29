import { Button, Intent, Text, Spinner } from '@blueprintjs/core';
import { ImageIcon, TrashIcon } from '@blueprintjs/icons/next';
import { isEmpty } from 'lodash';
import { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './UploadAttachmentPopoverContent.module.scss';
import type { AttachmentDocument } from '@bigcapital/sdk-ts';
import { Box, Group, Stack } from '@/components';
import { MIME_TYPES } from '@/components/Dropzone/mine-types';
import { AbilitySubject, AttachmentAction } from '@/constants/abilityOption';
import { SelectDocumentsDialog } from '@/containers/Documents/SelectDocumentsDialog';
import {
  ImportDropzoneField,
  ImportDropzoneFieldProps,
} from '@/containers/Import/ImportDropzoneFile';
import { useAbilityContext } from '@/hooks';
import {
  useAttachmentUploadLimits,
  useUploadAttachments,
} from '@/hooks/query/attachments';
import { useUncontrolled } from '@/hooks/useUncontrolled';
import { formatBytes } from '@/utils/format-bytes';

// Used when the server's file storage doesn't set a limit.
export const DEFAULT_MAX_FILE_SIZE = 5 * 1024 ** 2;

export interface AttachmentFile {
  originName: string;
  key: string;
  size: number;
  mimeType: string;
  loading?: boolean;
}
export type AttachmentFileCommon = AttachmentFile;
export type AttachmentFileLoaded = AttachmentFile;
export type AttachmentFileLoading = AttachmentFile & { loading: boolean };

interface UploadAttachmentsPopoverContentProps {
  initialValue?: AttachmentFile[];
  value?: AttachmentFile[];
  onChange?: (value: AttachmentFile[]) => void;
  onUploadedChange?: (value: AttachmentFile[]) => void;
  /** Previews the attachment of the given key. */
  onView: (key: string) => void;
  dropzoneFieldProps?: ImportDropzoneFieldProps;
}

/**
 * Uploads and list the attachments with ability to delete particular attachment.
 * @param {UploadAttachmentsPopoverContentProps}
 */
export function UploadAttachmentsPopoverContent({
  initialValue,
  value,
  onChange,
  onUploadedChange,
  onView,
  dropzoneFieldProps,
}: UploadAttachmentsPopoverContentProps) {
  const { data: uploadLimits } = useAttachmentUploadLimits();
  const maxFileSize = uploadLimits?.maxFileSize ?? DEFAULT_MAX_FILE_SIZE;

  // Controlled/uncontrolled value state.
  const [localFiles, handleFilesChange] = useUncontrolled<AttachmentFile[]>({
    finalValue: [],
    initialValue,
    value,
    onChange: onChange,
  });
  const ability = useAbilityContext();
  const [isSelecting, setIsSelecting] = useState(false);

  // Stops loading of the given attachment key and updates it to new key,
  // that came from the server-side after uploading is done.
  const stopLoadingAttachment = (
    files: AttachmentFile[],
    internalKey: string,
    newKey: string,
  ) => {
    return files.map((localFile) => {
      if (localFile.key === internalKey) {
        return {
          ...localFile,
          key: newKey,
          loading: false,
        };
      }
      return localFile;
    });
  };
  // Uploads the attachments.
  const { mutateAsync: uploadAttachments } = useUploadAttachments({
    onSuccess: (data, variables) => {
      const internalKey =
        variables instanceof FormData
          ? String(variables.get('internalKey') ?? '')
          : '';
      const newLocalFiles = stopLoadingAttachment(
        localFiles,
        internalKey,
        data.key,
      );
      handleFilesChange(newLocalFiles);
      onUploadedChange?.(newLocalFiles);
    },
  });
  // Deletes the attachment of the given file key.
  const handleClick = (key: string) => () => {
    const updatedFiles = localFiles.filter((file) => file.key !== key);
    handleFilesChange(updatedFiles);
    onUploadedChange?.(updatedFiles);
  };

  // Handle change dropzone.
  const handleChangeDropzone = (file: File | null) => {
    if (!file) {
      return;
    }
    const formData = new FormData();
    const key = Date.now().toString();

    formData.append('file', file);
    formData.append('internalKey', key);

    handleFilesChange([
      {
        originName: file.name,
        size: file.size,
        mimeType: file.type,
        key,
        loading: true,
      },
      ...localFiles,
    ]);
    uploadAttachments(formData);
  };

  /**
   * Attach documents that were uploaded before, without uploading them again.
   */
  const handleSelectDocuments = (documents: AttachmentDocument[]) => {
    const selectedFiles = documents.map(
      ({ key, originName, size, mimeType }) => ({
        key,
        originName,
        size,
        mimeType,
      }),
    );
    const updatedFiles = [...selectedFiles, ...localFiles];
    handleFilesChange(updatedFiles);
    onUploadedChange?.(updatedFiles);
  };

  return (
    <div className={styles.content}>
      <div>
        <Text className={styles.label}>Attach documents</Text>
        <Stack spacing={0}>
          <ImportDropzoneField
            uploadIcon={null}
            value={null}
            title={''}
            subtitle={'Drag and drop file here or choose file'}
            classNames={{ root: styles.dropzoneRoot }}
            onChange={handleChangeDropzone}
            dropzoneProps={{
              maxSize: maxFileSize,
              accept: [
                MIME_TYPES.doc,
                MIME_TYPES.docx,
                MIME_TYPES.pdf,
                MIME_TYPES.png,
                MIME_TYPES.jpeg,
              ],
            }}
            {...dropzoneFieldProps}
          />
          <Group className={styles.hintText}>
            <Box>Maximum: {formatBytes(maxFileSize)}</Box>
            {ability.can(AttachmentAction.View, AbilitySubject.Attachment) && (
              <Button
                small
                minimal
                intent={Intent.PRIMARY}
                onClick={() => setIsSelecting(true)}
                text={intl.get('attachments.choose_from_documents')}
              />
            )}
          </Group>
        </Stack>
        {isSelecting && (
          <SelectDocumentsDialog
            attachedKeys={localFiles.map(({ key }) => key)}
            onSelect={handleSelectDocuments}
            onClose={() => setIsSelecting(false)}
          />
        )}

        {!isEmpty(localFiles) && (
          <Stack spacing={0} className={styles.attachments}>
            {localFiles.map((localFile: AttachmentFile, index: number) => (
              <Group
                position={'apart'}
                className={styles.attachmentItem}
                key={index}
              >
                <Group spacing={14} className={styles.attachmentContent}>
                  <div className={styles.attachmentIconWrap}>
                    {localFile.loading ? (
                      <Spinner size={20} />
                    ) : (
                      <ImageIcon className={styles.attachmentIcon} />
                    )}
                  </div>
                  <Stack spacing={2}>
                    <Text className={styles.attachmentFilenameText}>
                      {localFile.originName}
                    </Text>
                    {localFile.loading ? (
                      <Text className={styles.attachmentLoadingText}>
                        Loading...
                      </Text>
                    ) : (
                      <Text className={styles.attachmentSizeText}>
                        {formatBytes(localFile.size)}
                      </Text>
                    )}
                  </Stack>
                </Group>

                {!localFile.loading && (
                  <Group spacing={2}>
                    <Button
                      small
                      minimal
                      intent={Intent.PRIMARY}
                      onClick={() => onView(localFile.key)}
                    >
                      View
                    </Button>
                    <Button
                      small
                      minimal
                      intent={Intent.DANGER}
                      onClick={handleClick(localFile.key)}
                    >
                      <TrashIcon />
                    </Button>
                  </Group>
                )}
              </Group>
            ))}
          </Stack>
        )}
      </div>
    </div>
  );
}
