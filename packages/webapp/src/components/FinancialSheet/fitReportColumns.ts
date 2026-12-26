import { get } from 'lodash';

const PHONE_REPORT_WIDTH = 600;
const NO_PERIOD = Number.POSITIVE_INFINITY;

export interface FittableColumn {
  key?: string;
  id?: string;
  className?: string;
  Header?: unknown;
  accessor?: unknown;
  align?: string;
  width?: number;
  minWidth?: number;
  Cell?: unknown;
  /** Cell on phones, to also show the value of a column that is left out. */
  PhoneCell?: unknown;
  columns?: FittableColumn[];
}

export interface ReportRow {
  children?: ReportRow[];
  [field: string]: unknown;
}

interface FitReportColumnsOptions {
  /** Width of the report table. */
  width: number;
  /** Columns that go first when there is no room for all, most wanted first. */
  priorityKeys?: string[];
}

interface FittedReportColumns<T> {
  /** The given columns themselves when they already fit. */
  columns: T[];
  hiddenCount: number;
  isPhone: boolean;
}

interface MeasuredColumn {
  column: FittableColumn;
  index: number;
  minWidth: number;
  isAmount: boolean;
  /** Number of the period of the column, the highest is the most wanted. */
  period: number;
}

/** Width of all columns at their usual widths. */
export const getReportWidth = (columns: FittableColumn[]): number =>
  getLeaves(columns).reduce((total, leaf) => total + getWidth(leaf), 0);

const getLeaves = (columns: FittableColumn[]): FittableColumn[] =>
  columns.flatMap((column) =>
    column.columns?.length ? getLeaves(column.columns) : [column],
  );

const getWidth = ({ width = 150 }: FittableColumn) => width;

const isAmountColumn = ({ align }: FittableColumn) => align === 'right';

const getValue = (row: ReportRow, { accessor }: FittableColumn): string =>
  String(
    (typeof accessor === 'function'
      ? accessor(row)
      : get(row, accessor as string)) ?? '',
  );

/** Length of the longest value of the column, at any depth of the report. */
const getLongestValue = (rows: ReportRow[], column: FittableColumn): number =>
  rows.reduce(
    (longest, row) =>
      Math.max(
        longest,
        getValue(row, column).length,
        getLongestValue(row.children ?? [], column),
      ),
    0,
  );

/** Whether the column has a value other than zero. */
const hasFigures = (rows: ReportRow[], column: FittableColumn): boolean =>
  rows.some(
    (row) =>
      /[1-9]/.test(getValue(row, column)) ||
      hasFigures(row.children ?? [], column),
  );

/** Numbers the periods of the report from 1, for each of their columns. */
const getPeriods = (columns: FittableColumn[]) =>
  new Map(
    columns
      .filter(({ key = '' }) => /^(date-range|period)-/.test(key))
      .flatMap((column, index) =>
        getLeaves([column]).map((leaf) => [leaf, index + 1] as const),
      ),
  );

const getLongestWord = ({ Header }: FittableColumn) =>
  typeof Header === 'string'
    ? Math.max(...Header.split(/\s+/).map((word) => word.length))
    : 0;

/** Position of the column in the priority list, after it for the others. */
const getRank = (column: FittableColumn, priorityKeys: string[]) => {
  const names = [column.key, column.id, column.accessor];
  const rank = priorityKeys.findIndex((key) => names.includes(key));
  return rank === -1 ? priorityKeys.length : rank;
};

/**
 * Fits the columns of a report to its width. When there is no room for all, it
 * keeps the first column, then as many as fit in the order of `priorityKeys`,
 * and then the others from left to right, or from the latest one with figures
 * for periods. Amounts always get the width that they need, the names take the
 * rest.
 */
export function fitReportColumns<T extends FittableColumn>(
  columns: T[],
  rows: ReportRow[],
  { width, priorityKeys = [] }: FitReportColumnsOptions,
): FittedReportColumns<T> {
  const leaves = getLeaves(columns);
  const fullWidth = getReportWidth(columns);
  if (width <= 0 || leaves.length === 0) {
    return { columns, hiddenCount: 0, isPhone: false };
  }

  const isPhone = width < PHONE_REPORT_WIDTH;
  // Widths of the bold digits and of the letters of the header.
  const digitWidth = isPhone ? 7.4 : 8.8;
  const letterWidth = isPhone ? 6.6 : 7.8;
  const padding = isPhone ? 20 : 26;
  const minDateWidth = isPhone ? 90 : 110;
  const minTextWidth = isPhone ? 78 : 110;
  const maxNameWidth = isPhone ? 120 : 180;
  const periods = getPeriods(columns);

  const measured = leaves.map((column, index): MeasuredColumn => {
    const isAmount = index > 0 && isAmountColumn(column);
    const isDate = [column.key, column.id].includes('date');
    const usualWidth = getWidth(column);
    const minNameWidth = Math.max(
      minTextWidth,
      Math.min(usualWidth * 0.4, maxNameWidth),
    );
    const minTextColumnWidth = index === 0 ? minNameWidth : minTextWidth;
    const period = periods.get(column) ?? NO_PERIOD;

    return {
      column,
      index,
      isAmount,
      // Periods that have no figures, such as future months, go last.
      period:
        period === NO_PERIOD || hasFigures(rows, column) ? period : -period,
      minWidth: isAmount
        ? Math.ceil(
            Math.max(
              getLongestValue(rows, column) * digitWidth,
              getLongestWord(column) * letterWidth,
              5 * digitWidth,
            ) + padding,
          )
        : Math.min(usualWidth, isDate ? minDateWidth : minTextColumnWidth),
    };
  });

  // The usual widths grow in proportion to fill the table.
  const isAmountCut = measured.some(
    ({ column, isAmount, minWidth }) =>
      isAmount && (getWidth(column) * width) / fullWidth < minWidth,
  );
  if (fullWidth <= width && !isAmountCut) {
    return { columns, hiddenCount: 0, isPhone };
  }

  const [first, ...others] = measured;
  // Phones have no room for texts that the report does not ask for.
  const isWanted = ({ column, isAmount }: MeasuredColumn) =>
    isAmount ||
    !isPhone ||
    priorityKeys.length === 0 ||
    getRank(column, priorityKeys) < priorityKeys.length;
  const candidates = others
    .filter(isWanted)
    .sort(
      (a, b) =>
        getRank(a.column, priorityKeys) - getRank(b.column, priorityKeys) ||
        (a.period === b.period ? 0 : b.period - a.period) ||
        a.index - b.index,
    );

  const shown = new Set([first]);
  let used = first.minWidth;
  for (const candidate of candidates) {
    // The most wanted column shows even if the names get less than their share.
    if (shown.size > 1 && used + candidate.minWidth > width) break;
    shown.add(candidate);
    used += candidate.minWidth;
  }

  // The names share the spare width, in proportion to their usual widths.
  const items = measured.filter((item) => shown.has(item));
  const flexible = items.filter((item) => !item.isAmount);
  const spare = width - used;
  const weight = flexible.reduce((sum, item) => sum + getWidth(item.column), 0);
  const widths = new Map<FittableColumn, number>();
  let passed = 0;
  let given = 0;
  items.forEach(({ column, isAmount, minWidth }) => {
    if (isAmount) {
      widths.set(column, minWidth);
      return;
    }
    // Running totals, so that the rounded widths add up to the exact width.
    passed += getWidth(column);
    const extra = Math.round((spare * passed) / weight) - given;
    given += extra;
    widths.set(column, minWidth + extra);
  });

  const pick = (list: FittableColumn[]): FittableColumn[] =>
    list.flatMap((column): FittableColumn[] => {
      if (column.columns?.length) {
        const children = pick(column.columns);
        return children.length ? [{ ...column, columns: children }] : [];
      }
      const fittedWidth = widths.get(column);
      if (fittedWidth === undefined) return [];
      const Cell = isPhone ? column.PhoneCell : undefined;
      return [
        {
          ...column,
          width: fittedWidth,
          minWidth: 0,
          ...(Cell ? { Cell } : {}),
        },
      ];
    });

  return {
    columns: pick(columns) as T[],
    hiddenCount: leaves.length - items.length,
    isPhone,
  };
}
