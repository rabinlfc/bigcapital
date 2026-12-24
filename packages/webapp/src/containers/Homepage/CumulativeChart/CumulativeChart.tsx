import { Fragment, useEffect } from 'react';
import {
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  useActiveTooltipLabel,
  XAxis,
  YAxis,
} from 'recharts';
import styles from './CumulativeChart.module.css';
import { toChartDate } from './cumulativeSeries';
import type { CumulativePoint } from './cumulativeSeries';
import type {
  DashboardChartSizeProps,
  DashboardDateRange,
} from '../dashboardTypes';

export interface CumulativeChartLine<TKey extends string> {
  key: TKey;
  color: string;
}

interface CumulativeChartProps<TKey extends string>
  extends DashboardChartSizeProps {
  ariaLabel: string;
  series: CumulativePoint<TKey>[];
  lines: ReadonlyArray<CumulativeChartLine<TKey>>;
  dateRange: DashboardDateRange;
  formatDate: (date: number) => string;
  onActiveDateChange: (date: number | null) => void;
}

export const cumulativeChartHeight = 160;

const margin = { top: 8, right: 8, bottom: 8, left: 8 };

/** Reports the scrubbed day, whether by pointer, touch or arrow keys. */
function ActiveDateObserver({
  onChange,
}: {
  onChange: (date: number | null) => void;
}) {
  const label = useActiveTooltipLabel();
  const date = label == null ? null : Number(label);

  useEffect(() => {
    onChange(date);
  }, [date, onChange]);
  useEffect(() => () => onChange(null), [onChange]);

  return null;
}

/** Bare running-total lines: values are read by scrubbing, not from axes. */
export function CumulativeChart<TKey extends string>({
  ariaLabel,
  series,
  lines,
  dateRange,
  formatDate,
  onActiveDateChange,
  width = '100%',
  height = cumulativeChartHeight,
}: CumulativeChartProps<TKey>) {
  const [start, end] = dateRange.map(toChartDate);
  const last = series[series.length - 1];

  return (
    <>
      <ResponsiveContainer width={width} height={height}>
        <LineChart data={series} margin={margin} aria-label={ariaLabel}>
          <XAxis
            hide
            dataKey="date"
            type="number"
            domain={[Math.min(start, series[0]?.date ?? start), end]}
          />
          <YAxis
            hide
            domain={[
              (min: number) => Math.min(min, 0),
              (max: number) => Math.max(max, 0),
            ]}
          />
          <ReferenceLine
            y={0}
            stroke="var(--homepage-muted)"
            strokeDasharray="1 5"
            strokeLinecap="round"
          />
          <ChartTooltip
            content={() => null}
            cursor={{ stroke: 'var(--homepage-muted)', strokeWidth: 1 }}
            isAnimationActive={false}
          />
          {lines.map(({ key, color }) => (
            <Fragment key={key}>
              <Line
                dataKey={key}
                type="linear"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                dot={false}
                activeDot={{
                  r: 5,
                  fill: color,
                  stroke: 'var(--homepage-card)',
                }}
                animationDuration={1200}
                animationEasing="ease-out"
              />
              {last && (
                <ReferenceDot
                  x={last.date}
                  y={last[key]}
                  r={3.5}
                  fill={color}
                  stroke="none"
                />
              )}
            </Fragment>
          ))}
          <ActiveDateObserver onChange={onActiveDateChange} />
        </LineChart>
      </ResponsiveContainer>
      <div className={styles.range}>
        <span>{formatDate(start)}</span>
        <span>{formatDate(end)}</span>
      </div>
    </>
  );
}
