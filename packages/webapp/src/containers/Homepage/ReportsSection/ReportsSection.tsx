import { ArrowUpRightIcon } from '@blueprintjs/icons/next';
import { useId, useState } from 'react';
import intl from 'react-intl-universal';
import { Link } from 'react-router-dom';
import { DashboardWidgetCard } from '../DashboardWidgetCard/DashboardWidgetCard';
import styles from './ReportsSection.module.css';
import type { FinancialSection } from '@/containers/FinancialStatements/FilterFinancialReports';
import { financialReportMenus } from '@/constants/financialReportsMenu';
import { useFilterFinancialReports } from '@/containers/FinancialStatements/FilterFinancialReports';

const collapsedReports = 4;

function ReportsGroup({ sectionTitle, reports }: FinancialSection) {
  const titleId = useId();
  const [isExpanded, setIsExpanded] = useState(false);
  const hiddenCount = reports.length - collapsedReports;
  const visibleReports = isExpanded
    ? reports
    : reports.slice(0, collapsedReports);

  return (
    <section className={styles.group} aria-labelledby={titleId}>
      <h3 className={styles.groupTitle} id={titleId}>
        {sectionTitle}
      </h3>
      <ul className={styles.list}>
        {visibleReports.map(({ title, link }) => (
          <li key={link}>
            <Link className={styles.report} to={link}>
              <span>{title}</span>
              <span className={styles.arrow} aria-hidden="true">
                <ArrowUpRightIcon size={12} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={isExpanded}
          aria-describedby={titleId}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded
            ? intl.get('homepage.reports.less')
            : intl.get('homepage.reports.more', { count: hiddenCount })}
        </button>
      )}
    </section>
  );
}

/** Shortcuts to every report the user can view. */
export function ReportsSection() {
  const sections = useFilterFinancialReports(financialReportMenus);

  if (!sections.length) {
    return null;
  }
  return (
    <DashboardWidgetCard
      title={intl.get('homepage.reports.title')}
      actions={
        <Link className={styles.viewAll} to="/financial-reports">
          {intl.get('homepage.reports.view_all')}
        </Link>
      }
    >
      <div className={styles.groups}>
        {sections.map((section) => (
          <ReportsGroup key={section.reports[0].link} {...section} />
        ))}
      </div>
    </DashboardWidgetCard>
  );
}
