import { BP_Table as BlueprintTable } from '@bigcapitalhq/blueprintjs-react-table';
import { CaretDownIcon, CaretUpIcon } from '@blueprintjs/icons';
import classNames from 'classnames';
import { useMemo } from 'react';
import intl from 'react-intl-universal';
import styles from './SortableTable.module.css';
import type {
  BP_RowData,
  BP_TableFeatures,
  BP_TableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import type { Column } from '@tanstack/react-table';
import type { FocusEvent, MouseEvent } from 'react';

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
  const SortIcon = sorted === 'desc' ? CaretDownIcon : CaretUpIcon;

  return (
    <button
      type="button"
      title={label}
      className={classNames(styles.header, {
        [styles.sorted]: sorted,
        [styles.alignEnd]: column.columnDef.meta?.textAlign === 'right',
      })}
      onFocus={syncBodyScroll}
      onMouseDown={stopPropagation}
      onClick={() => column.toggleSorting(sorted === 'asc')}
    >
      <span className={styles.label}>{label}</span>
      <SortIcon className={styles.icon} size={14} aria-hidden />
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

/** Blueprint table whose columns are sorted by clicking their headers. */
export function SortableTable<T extends BP_RowData>({
  columns,
  htmlProps,
  ...props
}: BP_TableProps<T>) {
  const sortableColumns = useMemo<BP_TableProps<T>['columns']>(
    () =>
      columns.map((definition) => {
        const label = definition.header;
        if (typeof label !== 'string') return definition;
        return {
          ...definition,
          header: ({ column }) => (
            <SortableHeader column={column} label={label} />
          ),
        } as typeof definition;
      }),
    [columns],
  );

  return (
    <BlueprintTable<T>
      {...props}
      columns={sortableColumns}
      htmlProps={{
        ...htmlProps,
        className: classNames(styles.table, htmlProps?.className),
      }}
      enableSorting
    />
  );
}
