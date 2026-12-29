import { Button, Tooltip } from '@blueprintjs/core';
import { ArrowsCwIcon, EyeIcon, EyeSlashIcon } from '@blueprintjs/icons/next';
import { useIsFetching } from '@tanstack/react-query';
import intl from 'react-intl-universal';
import styles from './HomepageContent.module.css';
import { useHomepageVisibility } from './HomepageProvider';
import { useRefreshDashboard } from '@/hooks/query/dashboard/queries';
import { dashboardKeys } from '@/hooks/query/dashboard/query-keys';

export function DashboardToolbar() {
  const { showSensitiveData, setShowSensitiveData } = useHomepageVisibility();
  const { refresh } = useRefreshDashboard();
  const isRefreshing = useIsFetching({ queryKey: dashboardKeys.all() }) > 0;

  return (
    <header className={styles.toolbar}>
      <div className={styles.toolbarStatus}>
        <Tooltip
          content={intl.get(
            showSensitiveData
              ? 'homepage.hide_sensitive_data'
              : 'homepage.show_sensitive_data',
          )}
          placement="top"
        >
          <Button
            type="button"
            variant="minimal"
            size="small"
            aria-label={intl.get('homepage.show_sensitive_data')}
            aria-pressed={showSensitiveData}
            icon={showSensitiveData ? <EyeIcon /> : <EyeSlashIcon />}
            onClick={() => setShowSensitiveData(!showSensitiveData)}
          />
        </Tooltip>
        <Tooltip content={intl.get('homepage.refresh')} placement="top">
          <Button
            type="button"
            variant="minimal"
            size="small"
            aria-label={intl.get('homepage.refresh')}
            icon={<ArrowsCwIcon />}
            loading={isRefreshing}
            disabled={isRefreshing}
            onClick={() => refresh()}
          />
        </Tooltip>
      </div>
    </header>
  );
}
