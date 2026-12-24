import { useLayoutEffect, useMemo, useState } from 'react';
import type {
  BP_RowData,
  BP_TableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import { NS } from '@/constants/classes';

const DEFAULT_COLUMN_SIZE = 150;

interface SizedColumn {
  id?: string;
  accessorKey?: unknown;
  size?: number;
  enableResizing?: boolean;
}

interface FittedColumnsOptions {
  /** Id of the table container; the library does not attach a `ref` to it. */
  tableId: string;
  /** Widths the user picked; those columns keep them. */
  columnSizing?: Record<string, number>;
  columnVisibility?: Record<string, boolean>;
  /** Width taken by the row headers and the checkboxes. */
  reservedWidth: number;
}

/**
 * Grows the columns to fill the table, in proportion to their sizes. Columns
 * never shrink below their size, a narrow table scrolls instead.
 */
export function useFittedColumns<T extends BP_RowData>(
  columns: BP_TableProps<T>['columns'],
  {
    tableId,
    columnSizing,
    columnVisibility,
    reservedWidth,
  }: FittedColumnsOptions,
) {
  const [tableWidth, setTableWidth] = useState(0);

  useLayoutEffect(() => {
    const viewport = document
      .getElementById(tableId)
      ?.querySelector(
        `.${NS}-table-quadrant-main > .${NS}-table-quadrant-scroll-container`,
      );
    if (!viewport) return undefined;

    const measure = () => setTableWidth(viewport.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [tableId]);

  return useMemo(() => {
    const sizes = columns.map((definition) => {
      const column = definition as SizedColumn;
      const id = column.id ?? String(column.accessorKey);
      const size = column.size ?? DEFAULT_COLUMN_SIZE;
      const pickedSize = columnSizing?.[id];
      const isVisible = columnVisibility?.[id] !== false;
      return {
        size: pickedSize ?? size,
        isVisible,
        canGrow:
          isVisible &&
          pickedSize === undefined &&
          column.enableResizing !== false,
      };
    });
    const sum = (items: typeof sizes) =>
      items.reduce((total, { size }) => total + size, 0);

    const spare =
      tableWidth - reservedWidth - sum(sizes.filter((s) => s.isVisible));
    const growable = sum(sizes.filter((s) => s.canGrow));
    if (spare <= 0 || growable === 0) return columns;

    // Running totals, so that the rounded widths add up to the exact width.
    let grown = 0;
    let given = 0;
    return columns.map((definition, index) => {
      const { size, canGrow } = sizes[index];
      if (!canGrow) return definition;
      grown += size;
      const extra = Math.round((spare * grown) / growable) - given;
      given += extra;
      return { ...definition, size: size + extra };
    }) as typeof columns;
  }, [columns, columnSizing, columnVisibility, reservedWidth, tableWidth]);
}
