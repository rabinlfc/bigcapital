import { Button, Intent } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import intl from 'react-intl-universal';
import type { WithDrawerActionsProps } from '@/containers/Drawer/withDrawerActions';
import type { DocumentExtractionType } from '@/hooks/query/ai-assistant';
import { DRAWERS } from '@/constants/drawers';
import { withDrawerActions } from '@/containers/Drawer/withDrawerActions';

interface CreateContactButtonProps extends WithDrawerActionsProps {
  type: DocumentExtractionType;
  /** The name read from the document. */
  companyName: string;
  onClick: () => void;
}

/**
 * Opens the form of a new vendor or customer with the name of the document.
 */
function CreateContactButtonRoot({
  // #withDrawerActions
  openDrawer,

  // #ownProps
  type,
  companyName,
  onClick,
}: CreateContactButtonProps) {
  const isBill = type === 'bill';

  const handleClick = () => {
    onClick();
    openDrawer(
      isBill ? DRAWERS.QUICK_WRITE_VENDOR : DRAWERS.QUICK_CREATE_CUSTOMER,
      { companyName },
    );
  };
  return (
    <Button small minimal intent={Intent.PRIMARY} onClick={handleClick}>
      {intl.get(isBill ? 'create_a_new_vendor' : 'create_a_new_customer')}
    </Button>
  );
}

export const CreateContactButton = FF.pipe(
  CreateContactButtonRoot,
  withDrawerActions,
);
