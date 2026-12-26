import { useEffect, useMemo, useState } from 'react';
import intl from 'react-intl-universal';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  useActiveTooltipLabel,
  XAxis,
  YAxis,
} from 'recharts';
import { StatementRangeBrush } from './StatementRangeBrush';
import { getDefaultSelection, getTrend, sumBuckets } from './statementSeries';
import styles from './StatementWidgetCard.module.css';
import type {
  StatementBucket,
  StatementMetric,
  StatementSelection,
} from './statementSeries';
import type { DashboardAmountFormatter } from '../dashboardFormat';

interface StatementChartProps {
  buckets: StatementBucket[];
  metric: StatementMetric;
  metricLabel: string;
  color: string;
  locale: string;
  formatAmount: DashboardAmountFormatter;
}

export const statementChartHeight = 290;

const axisWidth = 60;
const margin = { top: 60, right: 0, bottom: 0, left: 0 };

/** Reports the hovered bar, whether by pointer, touch or arrow keys. */
function ActiveBarObserver({
  onChange,
}: {
  onChange: (start: number | null) => void;
}) {
  const label = useActiveTooltipLabel();
  const start = label == null ? null : Number(label);

  useEffect(() => {
    onChange(start);
  }, [start, onChange]);

  return null;
}

/** Bars of one metric, with a highlighted range that is totalled above it. */
export function StatementChart({
  buckets,
  metric,
  metricLabel,
  color,
  locale,
  formatAmount,
}: StatementChartProps) {
  const [selected, setSelected] = useState<StatementSelection | null>(null);
  const [activeStart, setActiveStart] = useState<number | null>(null);
  const defaultSelection = useMemo(
    () => getDefaultSelection(buckets),
    [buckets],
  );
  const selection = selected ?? defaultSelection;
  const [first, last] = selection;

  const data = useMemo(() => {
    const trend = getTrend(buckets, metric);
    return buckets.map((bucket, index) => ({
      start: bucket.start,
      amount: bucket[metric],
      trend: trend[index],
      fill: index >= first && index <= last ? color : 'var(--homepage-bar)',
    }));
  }, [buckets, metric, color, first, last]);

  const { formatDate, formatTick, formatAxisAmount } = useMemo(() => {
    const isDaily = buckets[0]?.start === buckets[0]?.end;
    return {
      formatDate: new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format,
      formatTick: new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: isDaily ? 'numeric' : undefined,
        timeZone: 'UTC',
      }).format,
      formatAxisAmount: new Intl.NumberFormat(locale, {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format,
    };
  }, [buckets, locale]);

  // Weekly bars are labelled once a month, at the first bar starting in it.
  const ticks = useMemo(() => {
    const isDaily = buckets[0]?.start === buckets[0]?.end;
    return buckets
      .filter(
        ({ start }, index) =>
          isDaily ||
          index === 0 ||
          new Date(start).getUTCMonth() !==
            new Date(buckets[index - 1].start).getUTCMonth(),
      )
      .map(({ start }) => start);
  }, [buckets]);

  const formatSpan = (start: number, end: number) =>
    start === end
      ? formatDate(start)
      : `${formatDate(start)} – ${formatDate(end)}`;

  // The label follows the hovered bar, and rests on the highlighted range.
  const activeIndex = buckets.findIndex(({ start }) => start === activeStart);
  const [labelFirst, labelLast] =
    activeIndex >= 0 ? [activeIndex, activeIndex] : selection;
  const labelTotal = sumBuckets(buckets.slice(labelFirst, labelLast + 1));
  const center = (labelFirst + labelLast + 1) / 2 / buckets.length;

  return (
    // Time runs from left to right in every language.
    <div dir="ltr">
      <div className={styles.chart}>
        <div className={styles.labelTrack} style={{ left: axisWidth }}>
          <div
            className={styles.label}
            style={{
              left: `clamp(var(--label-half), ${center * 100}%, 100% - var(--label-half))`,
            }}
          >
            <strong>{formatAmount(labelTotal[metric])}</strong>
            <span>
              <bdi>{formatDate(buckets[labelFirst].start)}</bdi>
              {buckets[labelFirst].start !== buckets[labelLast].end && (
                <>
                  {' – '}
                  <bdi>{formatDate(buckets[labelLast].end)}</bdi>
                </>
              )}
            </span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={statementChartHeight}>
          <ComposedChart
            data={data}
            margin={margin}
            barCategoryGap="30%"
            aria-label={intl.get('homepage.statement.chart_label', {
              metric: metricLabel,
            })}
          >
            <CartesianGrid vertical={false} stroke="var(--homepage-divider)" />
            <XAxis
              dataKey="start"
              ticks={ticks}
              tickFormatter={formatTick}
              tickLine={false}
              axisLine={false}
              interval="preserveStart"
              minTickGap={16}
              tick={{ fill: 'var(--homepage-caption)', fontSize: 12 }}
            />
            <YAxis
              width={axisWidth}
              tickFormatter={formatAxisAmount}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--homepage-caption)', fontSize: 12 }}
            />
            <ReferenceLine y={0} stroke="var(--homepage-muted)" />
            <ChartTooltip
              content={() => null}
              cursor={{ fill: 'var(--homepage-balance-track)' }}
              isAnimationActive={false}
            />
            <Bar
              dataKey="amount"
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
            <Line
              dataKey="trend"
              type="monotone"
              stroke="var(--homepage-text)"
              strokeWidth={2}
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
            <ActiveBarObserver onChange={setActiveStart} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div
        className={styles.brushRow}
        style={{ paddingLeft: axisWidth, '--brush-color': color } as object}
      >
        <StatementRangeBrush
          values={buckets.map((bucket) => bucket[metric])}
          selection={selection}
          onSelectionChange={setSelected}
          formatRange={(from, to) =>
            formatSpan(buckets[from].start, buckets[to].end)
          }
        />
      </div>
      <table className={styles.srOnly}>
        <caption>
          {intl.get('homepage.statement.chart_label', { metric: metricLabel })}
        </caption>
        <thead>
          <tr>
            <th scope="col">{intl.get('homepage.statement.period')}</th>
            <th scope="col">{metricLabel}</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.start}>
              <th scope="row">{formatSpan(bucket.start, bucket.end)}</th>
              <td>{formatAmount(bucket[metric])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
