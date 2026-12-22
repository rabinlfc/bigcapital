import { Alert, Intent } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import intl from 'react-intl-universal';
import type { WithAlertActionsProps } from '@/containers/Alert/withAlertActions';
import type { WithAlertStoreConnectProps } from '@/containers/Alert/withAlertStoreConnect';
import { AppToaster } from '@/components';
import { withAlertActions } from '@/containers/Alert/withAlertActions';
import { withAlertStoreConnect } from '@/containers/Alert/withAlertStoreConnect';
import { useDeleteAttachment } from '@/hooks/query/attachments';

interface DocumentDeleteAlertProps
  extends Pick<WithAlertStoreConnectProps, 'isOpen'>,
    Pick<WithAlertActionsProps, 'closeAlert'> {
  name: string;
  payload: { documentKey: string };
}

/**
 * Document delete alert.
 */
function DocumentDeleteAlertInner({
  name,
  isOpen,
  payload: { documentKey },
  closeAlert,
}: DocumentDeleteAlertProps) {
  const { mutateAsync: deleteDocument, isPending } = useDeleteAttachment();

  const handleConfirm = () => {
    deleteDocument(documentKey)
      .then(() => {
        AppToaster.show({
          message: intl.get('documents.delete_success'),
          intent: Intent.SUCCESS,
        });
      })
      .catch(() => {
        AppToaster.show({
          message: intl.get('documents.delete_failed'),
          intent: Intent.DANGER,
        });
      })
      .finally(() => closeAlert(name));
  };

  return (
    <Alert
      cancelButtonText={intl.get('cancel')}
      confirmButtonText={intl.get('delete')}
      icon="trash"
      intent={Intent.DANGER}
      isOpen={isOpen}
      onCancel={() => closeAlert(name)}
      onConfirm={handleConfirm}
      loading={isPending}
    >
      <p>{intl.get('documents.delete_confirm')}</p>
    </Alert>
  );
}

export const DocumentDeleteAlert = FF.pipe(
  DocumentDeleteAlertInner,
  withAlertActions,
  withAlertStoreConnect(),
);
