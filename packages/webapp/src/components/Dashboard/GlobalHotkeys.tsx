import * as FF from 'fp-ts/function';
import React from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { useHistory } from 'react-router-dom';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { WithUniversalSearchActionsProps } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { NS } from '@/constants/classes';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { withUniversalSearchActions } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { useToggleSidebar } from '@/hooks/state/sidebarDrawer';
import { getDashboardRoutes } from '@/routes/dashboard';
import { setDarkTheme } from '@/utils/themeMode';

interface GlobalHotkeyRoute {
  path: string;
  hotkey?: string;
}

const handleToggleDarkMode = () => {
  setDarkTheme(!document.body.classList.contains(`${NS}-dark`));
};

type GlobalHotkeysProps = Pick<
  WithUniversalSearchActionsProps,
  'openGlobalSearch'
> &
  Pick<WithDialogActionsProps, 'openDialog'>;

function GlobalHotkeys({
  // withUniversalSearchActions
  openGlobalSearch,

  // #withDialogActions
  openDialog,
}: GlobalHotkeysProps) {
  const history = useHistory();
  const toggleSidebar = useToggleSidebar();
  const routes = getDashboardRoutes() as GlobalHotkeyRoute[];

  const globalHotkeys = routes
    .filter(({ hotkey }) => hotkey)
    .map(({ hotkey }) => hotkey)
    .toString();

  useHotkeys(
    globalHotkeys,
    (_event, handle) => {
      routes.map(({ path, hotkey }) => {
        if (handle.key === hotkey) {
          history.push(path);
        }
      });
    },
    [history],
  );
  useHotkeys('ctrl+/', () => toggleSidebar(), [toggleSidebar]);
  useHotkeys('shift+d', () => {
    openDialog('money-in', {});
  });
  useHotkeys('shift+q', () => {
    openDialog('money-out', {});
  });
  useHotkeys('/', () => {
    setTimeout(() => {
      openGlobalSearch();
    }, 0);
  });
  useHotkeys('shift+h', () => {
    handleToggleDarkMode();
  });

  return <div></div>;
}

export default FF.pipe(
  GlobalHotkeys,
  withUniversalSearchActions,
  withDialogActions,
);
