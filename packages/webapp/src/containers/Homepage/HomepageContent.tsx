import intl from 'react-intl-universal';
import { SHOW_BANK_ACCOUNT_CARDS } from './_constants';
import { AccountCards } from './AccountCards/AccountCards';
import { DashboardToolbar } from './DashboardToolbar';
import { DashboardWidgetGrid } from './DashboardWidgetGrid';
import styles from './HomepageContent.module.css';

export function HomepageContent() {
  return (
    <main className={styles.root} aria-label={intl.get('homepage.title')}>
      <DashboardToolbar />
      {SHOW_BANK_ACCOUNT_CARDS && <AccountCards />}
      <DashboardWidgetGrid />
    </main>
  );
}
