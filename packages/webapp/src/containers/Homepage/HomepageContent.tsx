import intl from 'react-intl-universal';
import {
  SHOW_BANK_ACCOUNT_CARDS,
  SHOW_OVERVIEW,
  SHOW_REPORTS,
  SHOW_STATEMENT,
} from './_constants';
import { AccountCards } from './AccountCards/AccountCards';
import { DashboardToolbar } from './DashboardToolbar';
import { DashboardWidgetGrid } from './DashboardWidgetGrid';
import styles from './HomepageContent.module.css';
import { OverviewSection } from './OverviewSection/OverviewSection';
import { ReportsSection } from './ReportsSection/ReportsSection';
import { StatementWidgetCard } from './StatementWidgetCard/StatementWidgetCard';

export function HomepageContent() {
  return (
    <main className={styles.root} aria-label={intl.get('homepage.title')}>
      <DashboardToolbar />
      {SHOW_BANK_ACCOUNT_CARDS && <AccountCards />}
      <div className={styles.sections}>
        {SHOW_STATEMENT && <StatementWidgetCard />}
        {SHOW_OVERVIEW && <OverviewSection />}
        <DashboardWidgetGrid />
        {SHOW_REPORTS && <ReportsSection />}
      </div>
    </main>
  );
}
