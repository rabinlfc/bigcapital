import { useFormikContext } from 'formik';
import { useBillTotal, type BillFormValues } from './utils';
import type { AttachmentFile } from '@/containers/Attachments/UploadAttachmentsPopoverContent';
import { AttachmentTotals } from '@/containers/Attachments/AttachmentTotals';
import { transformToCamelCase } from '@/utils';

/**
 * Compare the attached documents with the total as it is being edited.
 */
export function BillFormAttachmentTotals() {
  const { values } = useFormikContext<BillFormValues>();

  return (
    <AttachmentTotals
      attachments={transformToCamelCase(values.attachments) as AttachmentFile[]}
      total={useBillTotal()}
      currencyCode={values.currencyCode}
    />
  );
}
