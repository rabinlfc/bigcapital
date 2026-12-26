import classNames from 'classnames';
import { useId } from 'react';
import intl from 'react-intl-universal';
import { DashboardMoney } from '../DashboardSensitiveData';
import { statementMetrics, sumBuckets } from './statementSeries';
import styles from './StatementWidgetCard.module.css';
import type { StatementBucket, StatementMetric } from './statementSeries';
import type { DashboardAmountFormatter } from '../dashboardFormat';

const sparklineBars = 18;

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const size = Math.max(1, Math.ceil(values.length / sparklineBars));
  const bars: number[] = [];
  for (let index = 0; index < values.length; index += size) {
    bars.push(
      values.slice(index, index + size).reduce((sum, value) => sum + value, 0),
    );
  }
  const low = Math.min(0, ...bars);
  const spread = Math.max(0, ...bars) - low || 1;

  return (
    <svg
      className={styles.sparkline}
      viewBox={`0 0 ${bars.length * 4} 40`}
      aria-hidden="true"
    >
      {bars.map((value, index) => {
        const height = Math.max((Math.abs(value) / spread) * 40, 1);
        const top = ((spread + low - Math.max(value, 0)) / spread) * 40;
        return (
          <rect
            key={index}
            x={index * 4 + 1}
            y={Math.min(top, 39)}
            width={2}
            height={height}
            rx={1}
            fill={color}
          />
        );
      })}
    </svg>
  );
}

interface StatementMetricPickerProps {
  buckets?: StatementBucket[];
  metric: StatementMetric;
  onMetricChange: (metric: StatementMetric) => void;
  labels: Record<StatementMetric, string>;
  colors: Record<StatementMetric, string>;
  formatAmount: DashboardAmountFormatter;
  showSensitiveData: boolean;
}

/** Period totals that also pick the metric to chart. */
export function StatementMetricPicker({
  buckets,
  metric,
  onMetricChange,
  labels,
  colors,
  formatAmount,
  showSensitiveData,
}: StatementMetricPickerProps) {
  const name = useId();
  const totals = buckets && sumBuckets(buckets);

  return (
    <div
      className={styles.metrics}
      role="radiogroup"
      aria-label={intl.get('homepage.statement.metric')}
    >
      {statementMetrics.map((key) => (
        <label
          key={key}
          className={classNames(styles.metric, {
            [styles.metricSelected]: key === metric,
          })}
        >
          <input
            type="radio"
            className={styles.srOnly}
            name={name}
            value={key}
            checked={key === metric}
            onChange={() => onMetricChange(key)}
          />
          <span className={styles.metricText}>
            <span className={styles.metricLabel}>
              <span
                className={styles.swatch}
                style={
                  key === metric
                    ? { backgroundColor: colors[key], borderColor: colors[key] }
                    : undefined
                }
                aria-hidden="true"
              />
              {labels[key]}
            </span>
            <span className={styles.metricAmount}>
              {totals ? (
                <DashboardMoney
                  amount={totals[key]}
                  format={formatAmount}
                  visible={showSensitiveData}
                />
              ) : (
                <span
                  className={classNames('skeleton', styles.skeletonAmount)}
                  aria-hidden="true"
                />
              )}
            </span>
          </span>
          {buckets && showSensitiveData && (
            <Sparkline
              values={buckets.map((bucket) => bucket[key])}
              color={key === metric ? colors[key] : 'var(--homepage-bar)'}
            />
          )}
        </label>
      ))}
    </div>
  );
}
