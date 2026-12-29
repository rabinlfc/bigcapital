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
import {
  CircleInfoIcon,
  PencilIcon,
  SquareArrowUpRightIcon,
} from '@blueprintjs/icons/next';
import * as FF from 'fp-ts/function';
import { useEffect } from 'react';
import intl from 'react-intl-universal';
import { useHistory, useLocation } from 'react-router-dom';
import {
  DashboardHamburgerButton,
  DashboardQuickSearchButton,
  DashboardThemeToggle,
} from './_components';
import type { WithDashboardProps } from '@/containers/Dashboard/withDashboard';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { WithUniversalSearchActionsProps } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { Can, FormattedMessage as T, Hint, If } from '@/components';
import DashboardBackLink from '@/components/Dashboard/DashboardBackLink';
import DashboardBreadcrumbs from '@/components/Dashboard/DashboardBreadcrumbs';
import { OutlineIcon } from '@/components/OutlineIcon';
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
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { QuickNewDropdown } from '@/containers/QuickNewDropdown/QuickNewDropdown';
import { withUniversalSearchActions } from '@/containers/UniversalSearch/withUniversalSearchActions';
import { useNotificationsUnreadCount } from '@/hooks/query/notifications';
import { useDashboardMeta } from '@/hooks/query/users';
import { useDrawerActions } from '@/hooks/state/dashboard';
import { useToggleSidebar } from '@/hooks/state/sidebarDrawer';
import { useIsCompactScreen } from '@/hooks/useScreenSize';
import { useScrollEdge } from '@/hooks/useScrollEdge';

/**
 * Quick navigation links shown in the dashboard topbar.
 */
const TOPBAR_LINKS = [
  {
    text: <T id={'invoices'} />,
    href: '/invoices',
    ability: SaleInvoiceAction.View,
    subject: AbilitySubject.Invoice,
  },
  {
    text: <T id={'bills'} />,
    href: '/bills',
    ability: BillAction.View,
    subject: AbilitySubject.Bill,
  },
  {
    text: <T id={'sidebar.bank_accounts'} />,
    href: '/bank-accounts',
    ability: CashflowAction.View,
    subject: AbilitySubject.Cashflow,
  },
  {
    text: <T id={'sidebar.accounts_chart'} />,
    href: '/accounts',
    ability: AccountAction.View,
    subject: AbilitySubject.Account,
  },
  {
    text: <T id={'sidebar.trial_balance_sheet'} />,
    href: '/financial-reports/trial-balance-sheet',
    ability: ReportsAction.READ_TRIAL_BALANCE_SHEET,
    subject: AbilitySubject.Report,
  },
];

type DashboardTopbarProps = Pick<
  WithDashboardProps,
  'pageTitle' | 'pageHint' | 'editViewId' | 'sidebarExpended'
> &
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

  // #withDashboard
  sidebarExpended,

  // #withGlobalSearch
  openGlobalSearch,

  // #withDialogActions
  openDialog,
}: DashboardTopbarProps) {
  const history = useHistory();
  const toggleSidebar = useToggleSidebar();
  const isCompact = useIsCompactScreen();
  const location = useLocation();
  const { openDrawer } = useDrawerActions();
  const { data: unreadCount = 0 } = useNotificationsUnreadCount();
  const topbarRef = useScrollEdge<HTMLDivElement>();

  // A new page starts unscrolled.
  useEffect(() => {
    topbarRef.current?.removeAttribute('data-scrolled');
  }, [location.pathname, topbarRef]);
  const { data: dashboard } = useDashboardMeta();

  /**
   * Open the feedback form from the Help menu.
   */
  function handleShareFeedback() {
    openDialog(DialogsName.Feedback);
  }

  const handlerClickEditView = () => {
    history.push(`/custom_views/${editViewId}/edit`);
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
            disabled={isCompact}
          >
            <DashboardHamburgerButton
              expanded={sidebarExpended}
              onClick={toggleSidebar}
            />
          </Tooltip>
        </div>

        <div className="dashboard__breadcrumbs">
          <DashboardBreadcrumbs />
        </div>

        <div className="dashboard__title">
          <h1>{pageTitle}</h1>

          <If condition={!!pageHint}>
            <div className="dashboard__hint">
              <Hint content={pageHint} icon={<CircleInfoIcon />} />
            </div>
          </If>

          <If condition={!!editViewId}>
            <Button
              className={Classes.MINIMAL + ' button--view-edit'}
              icon={<PencilIcon />}
              aria-label={intl.get('edit_custom_view')}
              onClick={handlerClickEditView}
            />
          </If>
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
              <div className="dashboard__notifications">
                <Button
                  className={Classes.MINIMAL}
                  icon={<OutlineIcon icon="bell" />}
                  aria-label={intl.get('notifications')}
                  onClick={handleNotificationsClick}
                />
                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
            </Tooltip>

            <Popover
              className="dashboard__topbar-help"
              content={
                <Menu>
                  <MenuItem
                    text={'Documents'}
                    onClick={() => window.open(DOCS_BIGCAPITAL_LINK)}
                    labelElement={<SquareArrowUpRightIcon />}
                  />
                  <MenuItem
                    text={'Community support'}
                    onClick={() => window.open(COMMUNITY_BIGCAPITAL_LINK)}
                    labelElement={<SquareArrowUpRightIcon />}
                  />
                  <MenuItem
                    text={'Keyboard shortcuts'}
                    onClick={() => openDialog(DialogsName.KeyboardShortcutForm)}
                  />
                  {dashboard?.feedbackEnabled && (
                    <>
                      <MenuDivider />
                      <MenuItem
                        data-testId="share-feedback"
                        text={intl.get('feedback.title')}
                        onClick={handleShareFeedback}
                      />
                    </>
                  )}
                </Menu>
              }
            >
              <Button
                className={Classes.MINIMAL}
                icon={<OutlineIcon icon="circle-question-mark" />}
                aria-label={intl.get('help')}
              />
            </Popover>
            <DashboardThemeToggle />
          </NavbarGroup>
        </Navbar>
      </div>
    </div>
  );
}

export default FF.pipe(
  DashboardTopbar,
  withDialogActions,
  withDashboard(({ pageTitle, pageHint, editViewId, sidebarExpended }) => ({
    pageTitle,
    editViewId,
    sidebarExpended,
    pageHint,
  })),
  withUniversalSearchActions,
);
