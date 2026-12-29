import {
  Menu,
  MenuItem,
  MenuDivider,
  Button,
  Popover,
  Position,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import { useHistory } from 'react-router-dom';
import { UpgradeToGoMenuItem } from './UpgradeToGoMenuItem';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import { FormattedMessage as T } from '@/components';
import { OutlineIcon } from '@/components/OutlineIcon';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { useAuthenticatedAccount } from '@/hooks/query';
import { useAuthActions, useAuthOrganizationId } from '@/hooks/state';
import { firstLettersArgs } from '@/utils';

interface DashboardTopbarUserProps
  extends Pick<WithDialogActionsProps, 'openDialog'> {
  /** `card` adds the name and email, for the foot of the sidebar. */
  variant?: 'avatar' | 'card';
}

/**
 * Signed-in user, opening the account menu.
 */
function DashboardTopbarUser({
  // #withDialogActions
  openDialog,
  variant = 'avatar',
}: DashboardTopbarUserProps) {
  const history = useHistory();
  const { setLogout } = useAuthActions();

  // Retrieve authenticated user information.
  const { data: user } = useAuthenticatedAccount();
  const organizationId = useAuthOrganizationId();

  const onClickLogout = () => {
    setLogout();
  };

  const onKeyboardShortcut = () => {
    openDialog('keyboard-shortcuts');
  };

  return (
    <Popover
      content={
        <Menu className={'menu--logged-user-dropdown'}>
          <MenuItem
            multiline={true}
            className={'menu-item--profile'}
            text={
              <div>
                <div className="person">
                  {user.firstName} {user.lastName}
                </div>
                <div className="org">
                  <T id="organization_id" />: {organizationId}
                </div>
              </div>
            }
          />
          <MenuDivider />
          <MenuItem
            text={<T id={'keyboard_shortcuts'} />}
            onClick={onKeyboardShortcut}
          />
          <MenuItem
            text={<T id={'preferences'} />}
            onClick={() => history.push('/preferences')}
          />
          <MenuItem text={<T id={'logout'} />} onClick={onClickLogout} />
          <UpgradeToGoMenuItem />
        </Menu>
      }
      position={variant === 'card' ? Position.TOP_LEFT : Position.BOTTOM}
      minimal={variant === 'card'}
      fill={variant === 'card'}
    >
      {variant === 'card' ? (
        <button type="button" className="user-card">
          <span className="user-card__avatar" aria-hidden="true">
            {firstLettersArgs(user.firstName, user.lastName)}
          </span>
          <span className="user-card__details">
            <span className="user-card__name">
              {user.firstName} {user.lastName}
            </span>
            <span className="user-card__email">{user.email}</span>
          </span>
          <OutlineIcon icon="chevrons-up-down" />
        </button>
      ) : (
        <Button>
          <div className="user-text">
            {firstLettersArgs(user.firstName, user.lastName)}
          </div>
        </Button>
      )}
    </Popover>
  );
}
export default FF.pipe(DashboardTopbarUser, withDialogActions);
