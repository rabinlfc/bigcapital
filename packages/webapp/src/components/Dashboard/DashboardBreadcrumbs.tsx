import { Menu, Popover, MenuItem, Classes } from '@blueprintjs/core';
import { DotsThreeIcon, FolderIcon } from '@blueprintjs/icons/next';
import React from 'react';
import { Link, useHistory } from 'react-router-dom';
import { useDashboardBreadcrumbs } from './useDashboardBreadcrumbs';
import { OutlineIcon } from '@/components/OutlineIcon';

/**
 * Shows the current route's breadcrumbs in the dashboard topbar menu.
 */
function DashboardBreadcrumbs() {
  const history = useHistory();
  const breadcrumbs = useDashboardBreadcrumbs();

  // The current page is the title next to the trail.
  const ancestors = breadcrumbs.slice(0, -1);

  return (
    <>
      {ancestors.length > 0 && (
        <nav className="breadcrumb-trail" aria-label="Breadcrumbs">
          <ol>
            {ancestors.map(({ breadcrumb, match }) => (
              <li key={match.url}>
                <Link to={match.url}>{breadcrumb}</Link>
                <OutlineIcon icon="chevron-right" size={14} />
              </li>
            ))}
          </ol>
        </nav>
      )}
      <Popover
        placement="bottom-start"
        className="breadcrumb-menu"
        content={
          <Menu>
            {breadcrumbs.map(({ breadcrumb, match }) => (
              <MenuItem
                key={match.url}
                icon={<FolderIcon />}
                text={breadcrumb}
                onClick={() => history.push(match.url)}
              />
            ))}
          </Menu>
        }
      >
        <button
          type="button"
          aria-label="Breadcrumbs"
          className={Classes.BREADCRUMBS_COLLAPSED}
        >
          <DotsThreeIcon />
        </button>
      </Popover>
    </>
  );
}

export default DashboardBreadcrumbs;
