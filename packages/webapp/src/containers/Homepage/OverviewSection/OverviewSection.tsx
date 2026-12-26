import { Button, Icon } from '@blueprintjs/core';
import classNames from 'classnames';
import { useCallback, useEffect, useRef, useState } from 'react';
import intl from 'react-intl-universal';
import { Link } from 'react-router-dom';
import { HiddenDashboardValue } from '../DashboardSensitiveData';
import { DashboardWidgetCard } from '../DashboardWidgetCard/DashboardWidgetCard';
import { useHomepageVisibility } from '../HomepageProvider';
import { useDashboardOverview } from '../queries/useDashboardOverview';
import styles from './OverviewSection.module.css';
import type { DashboardOverviewResponse } from '@bigcapital/sdk-ts';
import type { IconName } from '@blueprintjs/core';
import { useAppIntlContext } from '@/components/AppIntlProvider';
import '@/style/components/Skeleton.scss';

type OverviewMetric = DashboardOverviewResponse['metrics'][number];

const metricDetails: Record<
  OverviewMetric['key'],
  { labelKey: string; icon: IconName; to: string }
> = {
  items: { labelKey: 'items', icon: 'box', to: '/items' },
  vendors: { labelKey: 'vendors', icon: 'shop', to: '/vendors' },
  customers: { labelKey: 'customers', icon: 'people', to: '/customers' },
  invoices: { labelKey: 'invoices', icon: 'document', to: '/invoices' },
  estimates: { labelKey: 'estimates', icon: 'clipboard', to: '/estimates' },
  bills: { labelKey: 'bills', icon: 'shopping-cart', to: '/bills' },
};

function OverviewCard({
  metric: { key, total, openingTotal },
  locale,
  showSensitiveData,
}: {
  metric: OverviewMetric;
  locale: string;
  showSensitiveData: boolean;
}) {
  const { labelKey, icon, to } = metricDetails[key];
  const added = total - openingTotal;
  // Without records to compare with, the number added says more.
  const growth =
    openingTotal > 0
      ? new Intl.NumberFormat(locale, {
          style: 'percent',
          signDisplay: 'exceptZero',
          maximumFractionDigits: 0,
        }).format(added / openingTotal)
      : new Intl.NumberFormat(locale, { signDisplay: 'exceptZero' }).format(
          added,
        );

  return (
    <Link className={styles.card} to={to}>
      <span className={styles.body}>
        <span>
          <span className={styles.label}>{intl.get(labelKey)}</span>
          <span className={styles.total}>
            {showSensitiveData ? (
              new Intl.NumberFormat(locale).format(total)
            ) : (
              <HiddenDashboardValue />
            )}
          </span>
        </span>
        <span className={styles.icon} aria-hidden="true">
          <Icon icon={icon} size={18} />
        </span>
      </span>
      <span className={styles.footer}>
        {showSensitiveData && (
          <>
            <span
              className={classNames(styles.growth, {
                [styles.growthUp]: added > 0,
              })}
            >
              {growth}
            </span>
            <span className={styles.period}>
              {intl.get('homepage.date_range.fiscal_year')}
            </span>
          </>
        )}
        <span className={styles.more}>
          {intl.get('homepage.overview.show_more')}
          <Icon icon="arrow-right" size={12} className={styles.arrow} />
        </span>
      </span>
    </Link>
  );
}

/** Record counts as a row of cards to page through. */
export function OverviewSection() {
  const { data, isPending } = useDashboardOverview();
  const { showSensitiveData } = useHomepageVisibility();
  const { currentLocale, direction } = useAppIntlContext();
  const listRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });
  const metrics = data?.metrics;

  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }
    // The offset is negative in right-to-left layouts.
    const offset = Math.abs(list.scrollLeft);
    const atStart = offset < 2;
    const atEnd = offset + list.clientWidth > list.scrollWidth - 2;
    setEdges((previous) =>
      previous.atStart === atStart && previous.atEnd === atEnd
        ? previous
        : { atStart, atEnd },
    );
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) {
      return undefined;
    }
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    return () => observer.disconnect();
  }, [metrics, updateEdges]);

  const scroll = (step: 1 | -1) => {
    const list = listRef.current;
    list?.scrollBy({
      left: step * (direction === 'rtl' ? -1 : 1) * list.clientWidth * 0.8,
    });
  };

  // The server leaves out what the user may not view.
  if (metrics && !metrics.length) {
    return null;
  }
  const title = intl.get('homepage.overview.title');
  if (!metrics) {
    return (
      <DashboardWidgetCard title={title}>
        {isPending ? (
          <div
            className={styles.list}
            role="status"
            aria-label={intl.get('homepage.overview.loading')}
          >
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                className={classNames('skeleton', styles.skeleton)}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : (
          <p className={styles.status} role="status">
            {intl.get('homepage.overview.unavailable')}
          </p>
        )}
      </DashboardWidgetCard>
    );
  }

  return (
    <DashboardWidgetCard
      title={title}
      actions={
        edges.atStart && edges.atEnd ? undefined : (
          <div className={styles.pager}>
            <Button
              type="button"
              size="small"
              icon={<Icon icon="arrow-left" className={styles.arrow} />}
              aria-label={intl.get('homepage.overview.previous')}
              disabled={edges.atStart}
              onClick={() => scroll(-1)}
            />
            <Button
              type="button"
              size="small"
              icon={<Icon icon="arrow-right" className={styles.arrow} />}
              aria-label={intl.get('homepage.overview.next')}
              disabled={edges.atEnd}
              onClick={() => scroll(1)}
            />
          </div>
        )
      }
    >
      <div ref={listRef} className={styles.list} onScroll={updateEdges}>
        {metrics.map((metric) => (
          <OverviewCard
            key={metric.key}
            metric={metric}
            locale={currentLocale}
            showSensitiveData={showSensitiveData}
          />
        ))}
      </div>
    </DashboardWidgetCard>
  );
}
