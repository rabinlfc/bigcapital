import type React from 'react';
import {
  Navbar,
  NavbarGroup,
  NavbarDivider,
  Button,
  Classes,
  Tooltip,
  Position,
  MenuItem,
  Menu,
  MenuDivider,
  Popover,
} from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import { useEffect } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import {
  DashboardHamburgerButton,
  DashboardQuickSearchButton,
} from './_components';
import type { WithDashboardProps } from '@/containers/Dashboard/withDashboard';
import type { WithDashboardActionsProps } from '@/containers/Dashboard/withDashboardActions';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { WithUniversalSearchActionsProps } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { Can, FormattedMessage as T, Icon, Hint, If } from '@/components';
import DashboardBackLink from '@/components/Dashboard/DashboardBackLink';
import DashboardBreadcrumbs from '@/components/Dashboard/DashboardBreadcrumbs';
import DashboardTopbarUser from '@/components/Dashboard/TopbarUser';
import {
  AbilitySubject,
  AccountAction,
  BillAction,
  CashflowAction,
  ReportsAction,
  SaleInvoiceAction,
} from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import { DRAWERS } from '@/constants/drawers';
import {
  COMMUNITY_BIGCAPITAL_LINK,
  DOCS_BIGCAPITAL_LINK,
} from '@/constants/routes';
import { withDashboard } from '@/containers/Dashboard/withDashboard';
import { withDashboardActions } from '@/containers/Dashboard/withDashboardActions';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { QuickNewDropdown } from '@/containers/QuickNewDropdown/QuickNewDropdown';
import { withUniversalSearchActions } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { useNotificationsUnreadCount } from '@/hooks/query/notifications';
import { useDrawerActions } from '@/hooks/state/dashboard';
import { useScrollEdge } from '@/hooks/useScrollEdge';

/**
 * Quick navigation links shown in the dashboard topbar.
 */
const TOPBAR_LINKS = [
  {
    text: <T id={'invoices'} />,
    href: '/invoices',
    color: 'var(--color-accent)',
    ability: SaleInvoiceAction.View,
    subject: AbilitySubject.Invoice,
  },
  {
    text: <T id={'bills'} />,
    href: '/bills',
    color: 'var(--color-orange-400)',
    ability: BillAction.View,
    subject: AbilitySubject.Bill,
  },
  {
    text: <T id={'sidebar.bank_accounts'} />,
    href: '/bank-accounts',
    color: 'var(--color-green-400)',
    ability: CashflowAction.View,
    subject: AbilitySubject.Cashflow,
  },
  {
    text: <T id={'sidebar.accounts_chart'} />,
    href: '/accounts',
    color: 'var(--color-purple-400)',
    ability: AccountAction.View,
    subject: AbilitySubject.Account,
  },
  {
    text: <T id={'sidebar.trial_balance_sheet'} />,
    href: '/financial-reports/trial-balance-sheet',
    color: 'var(--color-teal-400)',
    ability: ReportsAction.READ_TRIAL_BALANCE_SHEET,
    subject: AbilitySubject.Report,
  },
];

type DashboardTopbarProps = Pick<
  WithDashboardProps,
  'pageTitle' | 'pageHint' | 'editViewId' | 'sidebarExpended'
> &
  Pick<WithDashboardActionsProps, 'toggleSidebarExpand'> &
  Pick<WithUniversalSearchActionsProps, 'openGlobalSearch'> &
  Pick<WithDialogActionsProps, 'openDialog'>;

/**
 * Dashboard topbar.
 */
function DashboardTopbar({
  // #withDashboard
  pageTitle,
  editViewId,
  pageHint,

  // #withDashboardActions
  toggleSidebarExpand,

  // #withDashboard
  sidebarExpended,

  // #withGlobalSearch
  openGlobalSearch,

  // #withDialogActions
  openDialog,
}: DashboardTopbarProps) {
  const history = useHistory();
  const location = useLocation();
  const { openDrawer } = useDrawerActions();
  const { data: unreadCount = 0 } = useNotificationsUnreadCount();
  const topbarRef = useScrollEdge<HTMLDivElement>();

  // A new page starts unscrolled.
  useEffect(() => {
    topbarRef.current?.removeAttribute('data-scrolled');
  }, [location.pathname, topbarRef]);

  const handlerClickEditView = () => {
    history.push(`/custom_views/${editViewId}/edit`);
  };

  const handleSidebarToggleBtn = () => {
    toggleSidebarExpand();
  };

  const handleNotificationsClick = () => {
    openDrawer(DRAWERS.NOTIFICATIONS);
  };

  return (
    <div
      ref={topbarRef}
      className="dashboard__topbar"
      data-testId={'dashboard-topbar'}
    >
      <div className="dashboard__topbar-left">
        <div className="dashboard__topbar-sidebar-toggle">
          <Tooltip
            content={
              !sidebarExpended ? (
                <T id={'open_sidebar'} />
              ) : (
                <T id={'close_sidebar'} />
              )
            }
            position={Position.RIGHT}
          >
            <DashboardHamburgerButton onClick={handleSidebarToggleBtn} />
          </Tooltip>
        </div>

        <div className="dashboard__title">
          <h1>{pageTitle}</h1>

          <If condition={!!pageHint}>
            <div className="dashboard__hint">
              <Hint content={pageHint} />
            </div>
          </If>

          <If condition={!!editViewId}>
            <Button
              className={Classes.MINIMAL + ' button--view-edit'}
              icon={<Icon icon="pen" iconSize={13} />}
              onClick={handlerClickEditView}
            />
          </If>
        </div>

        <div className="dashboard__breadcrumbs">
          <DashboardBreadcrumbs />
        </div>
        <DashboardBackLink />
      </div>

      <div className="dashboard__topbar-right">
        <Navbar className="dashboard__topbar-navbar">
          <NavbarGroup>
            {TOPBAR_LINKS.map((link) => (
              <Can key={link.href} I={link.ability} a={link.subject}>
                <Button
                  className={`${Classes.MINIMAL} dashboard__topbar-link`}
                  style={{ '--link-color': link.color } as React.CSSProperties}
                  text={link.text}
                  active={location.pathname.startsWith(link.href)}
                  onClick={() => history.push(link.href)}
                />
              </Can>
            ))}
            <NavbarDivider />
            <DashboardQuickSearchButton onClick={() => openGlobalSearch()} />
            <QuickNewDropdown />
            <Tooltip
              content={<T id={'notifications'} />}
              position={Position.BOTTOM}
            >
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <Button
                  className={Classes.MINIMAL}
                  icon={<Icon icon={'notification-24'} iconSize={20} />}
                  onClick={handleNotificationsClick}
                />
                {unreadCount > 0 && (
                  <span
                    className="notification-badge"
                    style={{
                      position: 'absolute',
                      top: 2,
                      right: 2,
                      minWidth: '18px',
                      height: '18px',
                      padding: '0 5px',
                      fontSize: '11px',
                      lineHeight: '18px',
                      borderRadius: '9px',
                      backgroundColor: '#d70015',
                      color: 'white',
                      textAlign: 'center',
                      fontWeight: 600,
                      pointerEvents: 'none',
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
            </Tooltip>

            <Popover
              content={
                <Menu>
                  <MenuItem
                    text={'Documents'}
                    onClick={() => window.open(DOCS_BIGCAPITAL_LINK)}
                    labelElement={<Icon icon={'share'} iconSize={16} />}
                  />
                  <MenuItem
                    text={'Community support'}
                    onClick={() => window.open(COMMUNITY_BIGCAPITAL_LINK)}
                    labelElement={<Icon icon={'share'} iconSize={16} />}
                  />
                  <MenuItem
                    text={'Keyboard shortcuts'}
                    onClick={() => openDialog(DialogsName.KeyboardShortcutForm)}
                  />
                  <MenuDivider />
                  <MenuItem text={'Share feedback'} />
                </Menu>
              }
            >
              <Button
                className={Classes.MINIMAL}
                icon={<Icon icon={'help-24'} iconSize={20} />}
                text={<T id={'help'} />}
              />
            </Popover>
            <NavbarDivider />
          </NavbarGroup>
        </Navbar>

        <div className="dashboard__topbar-user">
          <DashboardTopbarUser />
        </div>
      </div>
    </div>
  );
}

export default FF.pipe(
  DashboardTopbar,
  withDialogActions,
  withDashboardActions,
  withDashboard(({ pageTitle, pageHint, editViewId, sidebarExpended }) => ({
    pageTitle,
    editViewId,
    sidebarExpended,
    pageHint,
  })),
  withUniversalSearchActions,
);
