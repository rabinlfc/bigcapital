import { BP_Table as BlueprintTable } from '@bigcapitalhq/blueprintjs-react-table';
import classNames from 'classnames';
import { useId, useMemo } from 'react';
import intl from 'react-intl-universal';
import { RowMenuContext, withRowMenuColumn } from './rowMenuColumn';
import styles from './SortableTable.module.css';
import { useFittedColumns } from './useFittedColumns';
import type { SmallScreenColumns } from './fitColumns';
import type {
  BP_RowData,
  BP_TableFeatures,
  BP_TableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import type { Column } from '@tanstack/react-table';
import type { FocusEvent, MouseEvent, ReactElement } from 'react';
import { OutlineIcon } from '@/components/OutlineIcon';

/** Row height of narrow tables, enough for two lines of text. */
const NARROW_ROW_HEIGHT = 56;
const NO_COLUMN_SIZING = {};

const SCROLL_CONTAINER = '.bp6-table-quadrant-scroll-container';

// Pressing a header sorts the column instead of selecting its cells.
const stopPropagation = (event: MouseEvent) => event.stopPropagation();

/**
 * Focusing a header that is partly out of view scrolls the header row alone,
 * so bring the body along to keep the columns aligned.
 */
const syncBodyScroll = ({ currentTarget }: FocusEvent<HTMLElement>) => {
  requestAnimationFrame(() => {
    const header = currentTarget.closest('.bp6-table-quadrant-top');
    const headerScroller = header?.querySelector(SCROLL_CONTAINER);
    const bodyScroller = currentTarget
      .closest('.bp6-table-container')
      ?.querySelector(`.bp6-table-quadrant-main > ${SCROLL_CONTAINER}`);
    if (headerScroller && bodyScroller) {
      bodyScroller.scrollLeft = headerScroller.scrollLeft;
    }
  });
};

interface SortableHeaderProps<T extends BP_RowData, TValue> {
  column: Column<BP_TableFeatures, T, TValue>;
  label: string;
}

/** Column label that sorts ascending, then switches direction on each click. */
export function SortableHeader<T extends BP_RowData, TValue>({
  column,
  label,
}: SortableHeaderProps<T, TValue>) {
  if (!column.getCanSort()) return <>{label}</>;

  const sorted = column.getIsSorted();

  return (
    <button
      type="button"
      title={label}
      className={classNames(styles.header, {
        [styles.sorted]: sorted,
        [styles.descending]: sorted === 'desc',
        [styles.alignEnd]: column.columnDef.meta?.textAlign === 'right',
      })}
      onFocus={syncBodyScroll}
      onMouseDown={stopPropagation}
      onClick={() => column.toggleSorting(sorted === 'asc')}
    >
      <span className={styles.label}>{label}</span>
      <OutlineIcon icon="chevron-down" size={14} className={styles.icon} />
      {sorted && (
        <span className={styles.status}>
          {intl.get(
            sorted === 'asc'
              ? 'table.sorted_ascending'
              : 'table.sorted_descending',
          )}
        </span>
      )}
    </button>
  );
}

type SortableTableProps<T extends BP_RowData> = BP_TableProps<T> & {
  /** Menu of a row, opened with the button of an extra last column. */
  renderRowMenu?: (row: { original: T }) => ReactElement | null;
  /** Columns kept on small screens; the others show in the record details. */
  smallScreenColumns?: SmallScreenColumns;
};

/**
 * Blueprint table that fills its width and whose columns are sorted by
 * clicking their headers. It never scrolls sideways on small screens.
 */
export function SortableTable<T extends BP_RowData>({
  columns,
  htmlProps,
  renderRowMenu,
  smallScreenColumns,
  enableSorting = true,
  ...props
}: SortableTableProps<T>) {
  const hasRowMenu = renderRowMenu !== undefined;
  const sortableColumns = useMemo<BP_TableProps<T>['columns']>(() => {
    const sortable = columns.map((definition) => {
      const label = definition.header;
      if (typeof label !== 'string') return definition;
      return {
        ...definition,
        header: ({ column }) => (
          <SortableHeader column={column} label={label} />
        ),
      } as typeof definition;
    });
    return hasRowMenu ? withRowMenuColumn<T>(sortable) : sortable;
  }, [columns, hasRowMenu]);
  const generatedId = useId();
  const tableId = htmlProps?.id ?? generatedId;
  const {
    columns: fittedColumns,
    fitsScreen,
    isNarrow,
  } = useFittedColumns<T>(sortableColumns, {
    tableId,
    columnSizing: props.state?.columnSizing,
    columnVisibility: props.columnVisibility,
    rowHeaderWidth:
      props.enableRowHeader === false ? 0 : (props.rowHeaderWidth ?? 30),
    selectionWidth: props.showRowSelectionCheckboxes
      ? (props.rowSelectionColumnWidth ?? 30)
      : 0,
    smallScreenColumns,
  });
  // The widths picked on a large screen don't fit, but are kept for it.
  const fittedProps: Partial<BP_TableProps<T>> = fitsScreen
    ? {
        state: { ...props.state, columnSizing: NO_COLUMN_SIZING },
        enableColumnResizing: false,
      }
    : {};
  const narrowProps: Partial<BP_TableProps<T>> = isNarrow
    ? {
        rowHeight: Math.max(Number(props.rowHeight) || 0, NARROW_ROW_HEIGHT),
        showRowSelectionCheckboxes: false,
      }
    : {};

  return (
    <RowMenuContext.Provider value={renderRowMenu}>
      <BlueprintTable<T>
        {...props}
        {...fittedProps}
        {...narrowProps}
        columns={fittedColumns}
        htmlProps={{
          ...htmlProps,
          id: tableId,
          className: classNames(
            styles.table,
            { [styles.narrow]: isNarrow },
            htmlProps?.className,
          ),
        }}
        enableSorting={enableSorting}
      />
    </RowMenuContext.Provider>
  );
}
