import {
  Button,
  Classes,
  Popover,
  PopoverInteractionKind,
} from '@blueprintjs/core';
import clsx from 'classnames';
import { Field, useFormikContext } from 'formik';
import { useMemo, useState } from 'react';
import { AttachmentsList } from './AttachmentsList';
import { AttachmentsViewer } from './AttachmentsViewerDialog';
import styles from './UploadAttachmentButton.module.scss';
import { UploadAttachmentsPopoverContent } from './UploadAttachmentsPopoverContent';
import type { AttachmentFile } from './UploadAttachmentsPopoverContent';
import type { FieldProps } from 'formik';
import { FFormGroup } from '@/components';
import { transformToCamelCase, transfromToSnakeCase } from '@/utils';

interface AttachmentFormValues {
  attachments?: unknown[];
}

function UploadAttachmentButtonButtonContentField({
  onView,
}: {
  onView: (key: string) => void;
}) {
  return (
    <Field name={'attachments'}>
      {({ form: { setFieldValue }, field: { value } }: FieldProps) => (
        <UploadAttachmentsPopoverContent
          value={transformToCamelCase(value) as AttachmentFile[]}
          onView={onView}
          onChange={(changedValue) => {
            setFieldValue(
              'attachments',
              transfromToSnakeCase(
                changedValue as unknown as Record<string, unknown>,
              ),
            );
          }}
        />
      )}
    </Field>
  );
}

export function UploadAttachmentButton() {
  const { values } = useFormikContext<AttachmentFormValues>();
  const uploadedFiles = values?.attachments?.length || 0;
  // The attachment opened in the large viewer.
  const [viewedKey, setViewedKey] = useState<string | null>(null);

  // The files still uploading can't be previewed yet.
  const attachments = useMemo(
    () =>
      (
        transformToCamelCase(values?.attachments ?? []) as AttachmentFile[]
      ).filter((attachment) => !attachment.loading),
    [values?.attachments],
  );

  return (
    <>
      <FFormGroup
        name={'attachments'}
        label={'Attachments'}
        className={styles.attachmentField}
        fastField={true}
      >
        <Popover
          interactionKind={PopoverInteractionKind.CLICK}
          popoverClassName={clsx(
            styles.popover,
            Classes.POPOVER_CONTENT_SIZING,
          )}
          placement={'top-start'}
          enforceFocus={false}
          autoFocus={false}
          content={
            <UploadAttachmentButtonButtonContentField onView={setViewedKey} />
          }
        >
          <Button className={styles.attachmentButton}>
            {uploadedFiles > 0 ? (
              <>Upload attachments ({uploadedFiles})</>
            ) : (
              <>Upload attachments</>
            )}
          </Button>
        </Popover>
      </FFormGroup>

      {attachments.length > 0 && (
        <div className={styles.documents}>
          <AttachmentsList attachments={attachments} onView={setViewedKey} />
        </div>
      )}
      <AttachmentsViewer
        isOpen={viewedKey !== null}
        onClose={() => setViewedKey(null)}
        attachments={attachments}
        initialKey={viewedKey}
      />
    </>
  );
}
