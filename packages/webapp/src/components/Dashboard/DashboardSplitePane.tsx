import classNames from 'classnames';
import * as FF from 'fp-ts/function';
import { debounce } from 'lodash';
import React, { useEffect, useState, useRef } from 'react';
import intl from 'react-intl-universal';
import { useLocation } from 'react-router-dom';
import SplitPane from 'react-split-pane';
import { withDashboard } from '@/containers/Dashboard/withDashboard';
import { useSidebarDrawer } from '@/hooks/state/sidebarDrawer';

/** Collapsed sidebar width; matches `$sidebar-mini-width`. */
const MINI_SIDEBAR_SIZE = 62;

interface DashboardSplitPaneProps {
  sidebarExpended: boolean;
  children?: React.ReactNode;
}

interface SplitPaneWithChildrenProps {
  allowResize?: boolean;
  split?: 'vertical' | 'horizontal';
  minSize?: number | string;
  maxSize?: number | string;
  defaultSize?: number | string;
  size?: number | string;
  onChange?: (size: number) => void;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

const SplitPaneComponent =
  SplitPane as unknown as React.ComponentType<SplitPaneWithChildrenProps>;

function DashboardSplitPane({
  sidebarExpended,
  children,
}: DashboardSplitPaneProps) {
  const initialSize = 232;
  const location = useLocation();
  const { isCompact, isOpen, closeDrawer } = useSidebarDrawer();

  // The drawer has done its job once a page is picked.
  useEffect(() => {
    closeDrawer();
  }, [location, closeDrawer]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        closeDrawer();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeDrawer]);

  const [defaultSize, setDefaultSize] = useState(
    parseInt(localStorage.getItem('dashboard-size') || '', 10) || initialSize,
  );
  const debounceSaveSize = useRef(
    debounce((size: number) => {
      localStorage.setItem('dashboard-size', String(size));
    }, 500),
  );
  const handleChange = (size: number) => {
    debounceSaveSize.current(size);
    setDefaultSize(size);
  };
  const sidebarSize = sidebarExpended ? defaultSize : MINI_SIDEBAR_SIZE;
  const sidebarOffset = isCompact ? 0 : sidebarSize;

  // The same panes serve every screen, styled as a drawer on compact ones, so
  // that rotating a tablet keeps the page and its unsaved changes.
  return (
    <>
      <SplitPaneComponent
        allowResize={sidebarExpended && !isCompact}
        split="vertical"
        minSize={200}
        maxSize={300}
        defaultSize={sidebarSize}
        size={sidebarSize}
        onChange={handleChange}
        style={
          { '--sidebar-offset': `${sidebarOffset}px` } as React.CSSProperties
        }
        className={classNames('primary', { 'is-sidebar-open': isOpen })}
      >
        {children}
      </SplitPaneComponent>
      {isOpen && (
        <button
          type="button"
          className="sidebar-drawer-backdrop"
          aria-label={intl.get('close')}
          onClick={closeDrawer}
        />
      )}
    </>
  );
}

export default FF.pipe(
  DashboardSplitPane,
  withDashboard(({ sidebarExpended }) => ({ sidebarExpended })),
);
