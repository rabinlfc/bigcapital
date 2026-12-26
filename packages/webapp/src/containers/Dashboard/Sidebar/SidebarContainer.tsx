import classNames from 'classnames';
import * as FF from 'fp-ts/function';
import React, { useEffect } from 'react';
import { Scrollbar } from 'react-scrollbars-custom';
import { useObserveSidebarExpendedBodyclass } from './hooks';
import {
  withDashboard,
  WithDashboardProps,
} from '@/containers/Dashboard/withDashboard';
import { useSidebarSubmenu } from '@/hooks/state';
import { useIsCompactScreen } from '@/hooks/useScreenSize';

interface SidebarContainerProps {
  children: React.ReactNode;
  /** Pinned below the scrolling menu. */
  footer?: React.ReactNode;
  sidebarExpended: boolean;
}

/**
 * Sidebar container/
 * @returns {JSX.Element}
 */
function SidebarContainerJSX({
  // #ownProps
  children,
  footer,

  // #withDashboard
  sidebarExpended: isWidened,
}: SidebarContainerProps) {
  // The drawer always shows the full menu.
  const isCompact = useIsCompactScreen();
  const sidebarExpended = isWidened || isCompact;
  const { submenuId } = useSidebarSubmenu();
  const isSubmenuOpen = Boolean(submenuId);
  const sidebarScrollerRef = React.useRef<HTMLDivElement | null>(null);

  // Toggles classname to body once sidebar expend/shrink.
  useObserveSidebarExpendedBodyclass(sidebarExpended);

  useEffect(() => {
    if (!sidebarExpended && sidebarScrollerRef.current) {
      sidebarScrollerRef.current.scrollTo({
        top: 0,
        left: 0,
      });
    }
  }, [sidebarExpended]);

  const handleSidebarMouseLeave = () => {
    if (!sidebarExpended && !isSubmenuOpen && sidebarScrollerRef.current) {
      sidebarScrollerRef.current.scrollTo({ top: 0, left: 0 });
    }
  };

  const scrollerElementRef = React.useCallback((ref: HTMLDivElement | null) => {
    sidebarScrollerRef.current = ref;
  }, []);

  return (
    <div
      className={classNames('sidebar', {
        'sidebar--mini-sidebar': !sidebarExpended,
      })}
      id="sidebar"
      onMouseLeave={handleSidebarMouseLeave}
    >
      <div
        className={classNames('sidebar__scroll-wrapper', {
          'is-submenu-open': isSubmenuOpen,
        })}
      >
        <div className="sidebar__scroller">
          <Scrollbar
            noDefaultStyles={true}
            scrollerProps={{ elementRef: scrollerElementRef }}
          >
            <div className="sidebar__inner">{children}</div>
          </Scrollbar>
        </div>
        {footer && <div className="sidebar__footer">{footer}</div>}
      </div>
    </div>
  );
}

export const SidebarContainer = FF.pipe(
  SidebarContainerJSX,
  withDashboard(({ sidebarExpended }: WithDashboardProps) => ({
    sidebarExpended,
  })),
);
