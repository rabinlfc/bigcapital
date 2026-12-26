import { useCallback } from 'react';
import { useIsCompactScreen } from '../useScreenSize';
import { useSidebarSubmnuActions } from './dashboard';
import {
  toggleExpendSidebar,
  toggleSidebarDrawer,
} from '@/store/dashboard/dashboard.actions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/** The sidebar as a drawer over the page, which it is on compact screens. */
export function useSidebarDrawer() {
  const dispatch = useAppDispatch();
  const isCompact = useIsCompactScreen();
  const isDrawerOpen = useAppSelector(
    (state) => state.dashboard.sidebarDrawerOpen,
  );
  const { closeSidebarSubmenu } = useSidebarSubmnuActions();

  const closeDrawer = useCallback(() => {
    // Beside the page, the submenu closes on its own terms.
    if (isCompact) {
      closeSidebarSubmenu();
    }
    dispatch(toggleSidebarDrawer(false));
  }, [isCompact, closeSidebarSubmenu, dispatch]);

  return { isCompact, isOpen: isCompact && isDrawerOpen, closeDrawer };
}

/** Opens the drawer on compact screens, and widens the sidebar on others. */
export function useToggleSidebar() {
  const dispatch = useAppDispatch();
  const isCompact = useIsCompactScreen();

  return useCallback(() => {
    dispatch(isCompact ? toggleSidebarDrawer() : toggleExpendSidebar());
  }, [dispatch, isCompact]);
}
