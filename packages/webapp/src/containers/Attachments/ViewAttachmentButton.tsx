import { Button, Intent } from '@blueprintjs/core';
import type { AttachmentFile } from './UploadAttachmentsPopoverContent';
import { useDownloadAttachment } from '@/hooks/query/attachments';

interface ViewAttachmentButtonProps {
  file: Pick<AttachmentFile, 'key' | 'originName'>;
}

/**
 * Downloads the original file of an attachment.
 */
export function ViewAttachmentButton({ file }: ViewAttachmentButtonProps) {
  const { mutate: downloadAttachment, isPending } = useDownloadAttachment();

  const handleViewBtnClick = () => {
    downloadAttachment({ key: file.key, filename: file.originName });
  };

  return (
    <Button
      small
      minimal
      onClick={handleViewBtnClick}
      disabled={isPending}
      intent={Intent.PRIMARY}
    >
      View
    </Button>
  );
}
