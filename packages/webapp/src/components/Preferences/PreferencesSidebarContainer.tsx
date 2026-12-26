// @ts-nocheck
import classNames from 'classnames';
import React from 'react';
import { Scrollbar } from 'react-scrollbars-custom';
import { CLASSES } from '@/constants/classes';
import { useIsPhoneScreen } from '@/hooks/useScreenSize';

export default function PreferencesSidebarContainer({ children }) {
  // A row of links that scrolls sideways on phones.
  const isPhone = useIsPhoneScreen();

  return (
    <div
      className={classNames(
        CLASSES.PREFERENCES_PAGE_SIDEBAR,
        CLASSES.PREFERENCES_SIDEBAR,
      )}
    >
      <div class="preferences-sidebar__wrapper">
        {isPhone ? (
          children
        ) : (
          <Scrollbar noDefaultStyles={true}>
            <div class="preferences-sidebar__inner">{children}</div>
          </Scrollbar>
        )}
      </div>
    </div>
  );
}
