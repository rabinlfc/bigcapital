import { Classes, Dialog } from '@blueprintjs/core';
import { useEffect, useState } from 'react';
import styles from './GmailInvoices.module.scss';

interface AttachmentPreviewDialogProps {
  file: File;
  onClose: () => void;
}

/** Previews a PDF or an image that is only in the memory of the browser. */
export function AttachmentPreviewDialog({
  file,
  onClose,
}: AttachmentPreviewDialogProps) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  return (
    <Dialog
      isOpen
      title={file.name}
      onClose={onClose}
      className={styles.dialog}
    >
      <div className={Classes.DIALOG_BODY}>
        {url &&
          (file.type === 'application/pdf' ? (
            <iframe className={styles.frame} src={url} title={file.name} />
          ) : (
            <img className={styles.image} src={url} alt={file.name} />
          ))}
      </div>
    </Dialog>
  );
}
