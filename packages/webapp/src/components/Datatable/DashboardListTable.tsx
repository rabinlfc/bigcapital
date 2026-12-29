import { withPagination } from '@bigcapitalhq/blueprintjs-react-table';
import { functionalUpdate } from '@tanstack/react-table';
import { mapValues, noop } from 'lodash';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './DashboardListTable.module.css';
import '@bigcapitalhq/blueprintjs-react-table/styles.css';
import type { SmallScreenColumns } from './fitColumns';
import type { TableQuery } from '@/store/store.types';
import type {
  BP_BodyElementProps,
  BP_PaginatedTableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import {
  DashboardContentTable,
  EmptyStatus,
  MaterialProgressBar,
} from '@/components';
import {
  getDashboardTableProps,
  getRowId,
  onCellDetailClick,
  TABLE_LOADING_OPTIONS,
  useTableRowSelection,
} from '@/components/Datatable/blueprintTable';
import { getGroupDividers } from '@/components/Datatable/groupDividers';
import { Pagination } from '@/components/Datatable/Pagination';
import { SortableTable } from '@/components/Datatable/SortableTable';
import { OutlineIcon } from '@/components/OutlineIcon';
import { useMemorizedColumnsWidths } from '@/hooks';

const PAGE_SIZE_OPTIONS = [20, 30, 50, 75, 100, 150];
const GROUP_DIVIDER_HEIGHT = 36;
const HIDDEN_EXPANDER_PROPS = { style: { display: 'none' } };
const EMPTY_SELECTED_IDS: number[] = [];
// Rows below the fold appear at once.
const ANIMATED_ROWS = 20;
const ROW_STAGGER_MS = 25;

interface DashboardListTableConfig<TRecord, TActions> {
  tableName: string;
  rowName: string;
  identifierColumn: string;
  /** Columns kept on small screens, with their relative widths. */
  smallScreenColumns: SmallScreenColumns;
  /** Optional row menu, opened from the last column or with a right click. */
  ActionsMenu?: React.ComponentType<{
    row: { original: TRecord };
    payload: TActions;
  }>;
  /**
   * Optional label of the record group. The list must come ordered by the
   * group, a labelled divider is drawn wherever the label changes.
   */
  getGroupLabel?: (record: TRecord) => string;
}

type DashboardListTableSelectionProps =
  | { selectedIds: number[]; setSelectedIds: (ids: number[]) => void }
  | { selectedIds?: never; setSelectedIds?: never };

type DashboardListTableProps<TRecord extends { id: number }, TActions> = {
  columns: BP_PaginatedTableProps<TRecord>['columns'];
  data: TRecord[] | undefined;
  /** An unknown total keeps the current page while its request is in flight. */
  total: number | undefined;
  loading: boolean;
  fetching: boolean;
  emptyMessage?: string;
  emptyState?: React.ReactNode;
  compact: boolean;
  query: Partial<TableQuery>;
  setQuery: (query: Partial<TableQuery>) => void;
  actions: TActions;
} & DashboardListTableSelectionProps;

export function createDashboardListTable<
  TRecord extends { id: number },
  TActions extends { onViewDetails: (record: TRecord) => void },
>({
  tableName,
  rowName,
  identifierColumn,
  smallScreenColumns,
  ActionsMenu,
  getGroupLabel,
}: DashboardListTableConfig<TRecord, TActions>) {
  type TableProps = BP_PaginatedTableProps<TRecord>;
  const PaginatedTable = withPagination<TRecord>(
    SortableTable,
  ) as React.ComponentType<
    TableProps & React.ComponentProps<typeof SortableTable<TRecord>>
  >;
  const rowIdAttribute = `data-${rowName}-id` as const;
  const emptyRows: TRecord[] = [];

  return function DashboardListTable({
    columns,
    data = emptyRows,
    total,
    loading,
    fetching,
    emptyMessage,
    emptyState,
    compact,
    query,
    setQuery,
    selectedIds,
    setSelectedIds,
    actions,
  }: DashboardListTableProps<TRecord, TActions>) {
    const [columnSizing, setColumnSizing] =
      useMemorizedColumnsWidths(tableName);
    const { rowSelection, onRowSelectionChange } = useTableRowSelection(
      selectedIds ?? EMPTY_SELECTED_IDS,
      setSelectedIds ?? noop,
    );
    const pagination = {
      pageIndex: query.pageIndex ?? 0,
      pageSize: query.pageSize ?? 20,
    };
    const sorting = query.sortBy ?? [];
    const state = { columnSizing, pagination, sorting };
    const loadingOptions = loading ? TABLE_LOADING_OPTIONS : undefined;
    const hasRows = data.length > 0;

    // The total is unknown while a page loads, so keep showing the last one.
    const lastTotal = React.useRef(total);
    React.useEffect(() => {
      if (total !== undefined) lastTotal.current = total;
    }, [total]);
    const shownTotal = total ?? (loading ? lastTotal.current : undefined);

    const tableColumns = React.useMemo(
      () =>
        columns.map((definition) =>
          definition.id === identifierColumn
            ? {
                ...definition,
                meta: {
                  ...definition.meta,
                  bodyCellInnerClassName: styles.identifier,
                },
              }
            : definition,
        ) as typeof columns,
      [columns],
    );

    const groupDividers = React.useMemo(
      () =>
        getGroupLabel && !loading ? getGroupDividers(data, getGroupLabel) : {},
      [data, loading],
    );
    // The dividers are drawn as always expanded row details.
    const dividerProps: Partial<TableProps> = getGroupLabel
      ? {
          expandedRows: mapValues(groupDividers, () => true),
          getRowCanExpand: (row) => row.id in groupDividers,
          rowExpanderButtonProps: HIDDEN_EXPANDER_PROPS,
          rowDetailHeight: GROUP_DIVIDER_HEIGHT,
          renderRowDetail: (row) => (
            <div className={styles.groupDivider}>{groupDividers[row.id]}</div>
          ),
        }
      : {};

    const onSortingChange: TableProps['onSortingChange'] = (update) => {
      setQuery({ sortBy: functionalUpdate(update, sorting) });
    };
    const onPaginationChange: TableProps['onPaginationChange'] = (update) => {
      setQuery(functionalUpdate(update, pagination));
    };
    const onPageChange = (next: { page: number; pageSize: number }) => {
      setQuery({ pageIndex: next.page - 1, pageSize: next.pageSize });
    };
    const getCellProps: TableProps['getCellProps'] = ({ row, column }) => {
      const props: BP_BodyElementProps = {
        'data-testId':
          column.id === identifierColumn ? `${rowName}-row` : undefined,
        className:
          !loading && row.index < ANIMATED_ROWS
            ? styles.enteringCell
            : undefined,
        style: { animationDelay: `${row.index * ROW_STAGGER_MS}ms` },
        onClick: onCellDetailClick(() => actions.onViewDetails(row.original)),
      };
      props[rowIdAttribute] = row.original.id;
      return props;
    };
    const bodyContextMenuRenderer: TableProps['bodyContextMenuRenderer'] =
      ActionsMenu
        ? (context) => {
            const row = context.getTargetRow();
            return row && <ActionsMenu row={row} payload={actions} />;
          }
        : undefined;

    return (
      <DashboardContentTable>
        {fetching && !loading && <MaterialProgressBar />}
        {selectedIds && selectedIds.length > 0 && (
          <div className={styles.selection}>
            <div className={styles.selectionBar}>
              <span aria-live="polite">
                {intl.get('table.selected_count', {
                  count: selectedIds.length,
                })}
              </span>
              <button
                type="button"
                className={styles.clearSelection}
                aria-label={intl.get('table.clear_selection')}
                onClick={() => setSelectedIds?.([])}
              >
                <OutlineIcon icon="x" size={14} />
              </button>
            </div>
          </div>
        )}

        <PaginatedTable
          columns={tableColumns}
          smallScreenColumns={smallScreenColumns}
          data={data}
          getRowId={getRowId}
          enableRowHeader={false}
          {...getDashboardTableProps(compact)}
          manualSorting
          onSortingChange={onSortingChange}
          manualPagination
          autoResetPageIndex={false}
          rowCount={total}
          showPaginationBar={false}
          onPaginationChange={onPaginationChange}
          state={state}
          onColumnSizingChange={setColumnSizing}
          renderRowMenu={
            ActionsMenu &&
            ((row) => <ActionsMenu row={row} payload={actions} />)
          }
          showRowSelectionCheckboxes={selectedIds !== undefined}
          rowSelection={rowSelection}
          onRowSelectionChange={onRowSelectionChange}
          getCellProps={getCellProps}
          bodyContextMenuRenderer={bodyContextMenuRenderer}
          enableBodyContextMenu={Boolean(ActionsMenu) && !fetching}
          enableGhostCells
          {...dividerProps}
          loadingOptions={loadingOptions}
        />

        {!loading &&
          !hasRows &&
          (emptyState ?? (
            <EmptyStatus
              title={
                emptyMessage ?? intl.get('there_is_no_results_in_the_table')
              }
            />
          ))}
        {(hasRows || pagination.pageIndex > 0) && (
          <div className="dashboard__datatable-footer">
            <Pagination
              currentPage={pagination.pageIndex + 1}
              total={shownTotal}
              size={pagination.pageSize}
              pageSizesOption={PAGE_SIZE_OPTIONS}
              onPageChange={onPageChange}
              onPageSizeChange={onPageChange}
            />
          </div>
        )}
      </DashboardContentTable>
    );
  };
}
