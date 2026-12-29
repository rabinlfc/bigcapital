import { Button, Classes } from '@blueprintjs/core';
import React from 'react';
import intl from 'react-intl-universal';
import { FormattedMessage as T } from '@/components';
import { OutlineIcon } from '@/components/OutlineIcon';
import { useGetUniversalSearchTypeOptions } from '@/containers/UniversalSearch/utils';
import { useIsDarkMode } from '@/hooks/useDarkMode';
import { setDarkTheme } from '@/utils/themeMode';

export function DashboardTopbarSubscriptionMessage() {
  return (
    <div className="dashboard__topbar-subscription-msg">
      <span>
        <T id={'dashboard.subscription_msg.period_over'} />
      </span>
    </div>
  );
}

/**
 * Renders the sidebar toggle with a localized accessible name.
 */
export function DashboardHamburgerButton({
  expanded,
  ...props
}: React.ComponentProps<typeof Button> & { expanded: boolean }) {
  return (
    <Button
      minimal
      icon={<OutlineIcon icon="panel-left" size={18} />}
      {...props}
      aria-label={intl.get('menu')}
      aria-expanded={expanded}
    />
  );
}

/**
 * Dashboard quick search button.
 */
export function DashboardQuickSearchButton(
  rest: React.ComponentProps<typeof Button>,
) {
  const searchTypeOptions = useGetUniversalSearchTypeOptions();

  // Can't continue if there is no any search type option.
  if (searchTypeOptions.length <= 0) {
    return null;
  }
  return (
    <Button
      className={`${Classes.MINIMAL} dashboard__search`}
      icon={<OutlineIcon icon="search" />}
      text={<T id={'quick_find'} />}
      rightIcon={<kbd>/</kbd>}
      {...rest}
    />
  );
}

/**
 * Light and dark theme switch.
 */
export function DashboardThemeToggle() {
  const isDark = useIsDarkMode();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={intl.get('dark_theme')}
      className="theme-toggle"
      onClick={() => setDarkTheme(!isDark)}
    >
      <OutlineIcon icon="moon" size={15} />
      <OutlineIcon icon="sun" size={15} />
    </button>
  );
}
