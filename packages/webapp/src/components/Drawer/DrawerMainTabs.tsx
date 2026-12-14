import { Tabs, TabsProps, TabId } from '@blueprintjs/core';
import React from 'react';
import styled from 'styled-components';
import { NS } from '@/constants/classes';

export interface DrawerMainTabsProps extends Omit<TabsProps, 'id'> {
  id?: TabId;
}

/**
 * Drawer main tabs.
 */
export function DrawerMainTabs({
  children,
  ...restProps
}: DrawerMainTabsProps) {
  return (
    <DrawerMainTabsRoot>
      <Tabs animate={true} large={true} {...(restProps as TabsProps)}>
        {children}
      </Tabs>
    </DrawerMainTabsRoot>
  );
}

const DrawerMainTabsRoot = styled.div`
  .${NS}-tabs {
    --x-tab-list-border: var(--color-separator);
    --x-tab-item-text: var(--color-label-secondary);

    --x-tab-list-background: transparent;

    --x-tab-item-height: 36px;

    .${NS}-tab-list {
      position: relative;
      background-color: var(--x-tab-list-background);
      padding: 0 15px;
      border-bottom: 2px solid var(--x-tab-list-border);

      > *:not(:last-child) {
        margin-right: 25px;
      }
      .${NS}-tab {
        color: var(--x-tab-item-text);
        line-height: var(--x-tab-item-height);
      }
      &.${NS}-large > .${NS}-tab {
        font-size: 15px;
        margin: 0 1rem;

        &[aria-selected='true'],
        &:not([aria-disabled='true']):hover {
          color: var(--color-primary);
        }
      }
      .${NS}-tab-indicator-wrapper .${NS}-tab-indicator {
        height: 2px;
        bottom: -2px;
      }
    }

    .${NS}-tab-panel {
      margin-top: 0;

      .card {
        margin: 15px;
      }
    }
  }
`;
