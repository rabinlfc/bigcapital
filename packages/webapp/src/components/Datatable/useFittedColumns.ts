import { useLayoutEffect, useMemo, useState } from 'react';
import { fitColumns } from './fitColumns';
import type { SmallScreenColumns } from './fitColumns';
import type {
  BP_RowData,
  BP_TableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import { NS } from '@/constants/classes';
import { useIsFittedTableScreen } from '@/hooks/useScreenSize';

interface FittedColumnsOptions {
  /** Id of the table container; the library does not attach a `ref` to it. */
  tableId: string;
  columnSizing?: Record<string, number>;
  columnVisibility?: Record<string, boolean>;
  rowHeaderWidth: number;
  selectionWidth: number;
  smallScreenColumns?: SmallScreenColumns;
}

/** Fits the columns to the measured width of the table. */
export function useFittedColumns<T extends BP_RowData>(
  columns: BP_TableProps<T>['columns'],
  {
    tableId,
    columnSizing,
    columnVisibility,
    rowHeaderWidth,
    selectionWidth,
    smallScreenColumns,
  }: FittedColumnsOptions,
) {
  const [tableWidth, setTableWidth] = useState(0);
  const fitsScreen = useIsFittedTableScreen();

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

  const fitted = useMemo(
    () =>
      fitColumns(columns, {
        tableWidth,
        rowHeaderWidth,
        selectionWidth,
        columnSizing,
        columnVisibility,
        fitsScreen,
        smallScreenColumns,
      }),
    [
      columns,
      columnSizing,
      columnVisibility,
      fitsScreen,
      rowHeaderWidth,
      selectionWidth,
      smallScreenColumns,
      tableWidth,
    ],
  );

  return {
    columns: fitted.columns as typeof columns,
    isNarrow: fitted.isNarrow,
    fitsScreen,
  };
}
