import { withPagination } from '@bigcapitalhq/blueprintjs-react-table';
import { functionalUpdate } from '@tanstack/react-table';
import { mapValues, noop } from 'lodash';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './DashboardListTable.module.css';
import '@bigcapitalhq/blueprintjs-react-table/styles.css';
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
import { SortableTable } from '@/components/Datatable/SortableTable';
import { useMemorizedColumnsWidths } from '@/hooks';

const PAGE_SIZE_OPTIONS = [20, 30, 50, 75, 100, 150];
const PAGINATION_BUTTON_PROPS = { small: true };
const GROUP_DIVIDER_HEIGHT = 36;
const HIDDEN_EXPANDER_PROPS = { style: { display: 'none' } };
const EMPTY_SELECTED_IDS: number[] = [];

interface DashboardListTableConfig<TRecord, TActions> {
  tableName: string;
  rowName: string;
  identifierColumn: string;
  /** Optional row context menu; the list stays click-through without it. */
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
  ActionsMenu,
  getGroupLabel,
}: DashboardListTableConfig<TRecord, TActions>) {
  type TableProps = BP_PaginatedTableProps<TRecord>;
  const PaginatedTable = withPagination<TRecord>(SortableTable);
  const rowIdAttribute = `data-${rowName}-id` as const;
  const emptyRows: TRecord[] = [];

  return function DashboardListTable({
    columns,
    data = emptyRows,
    total,
    loading,
    fetching,
    emptyMessage,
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
    const getCellProps: TableProps['getCellProps'] = ({ row, column }) => {
      const props: BP_BodyElementProps = {
        'data-testId':
          column.id === identifierColumn ? `${rowName}-row` : undefined,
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
        <PaginatedTable
          columns={columns}
          data={data}
          getRowId={getRowId}
          enableRowHeader={false}
          {...getDashboardTableProps(compact)}
          manualSorting
          onSortingChange={onSortingChange}
          manualPagination
          autoResetPageIndex={false}
          rowCount={total}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          paginationWithEdges={false}
          paginationButtonProps={PAGINATION_BUTTON_PROPS}
          pageSizeButtonProps={PAGINATION_BUTTON_PROPS}
          showPaginationBar={hasRows || pagination.pageIndex > 0}
          onPaginationChange={onPaginationChange}
          state={state}
          onColumnSizingChange={setColumnSizing}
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
        {!loading && !hasRows && (
          <EmptyStatus
            title={emptyMessage ?? intl.get('there_is_no_results_in_the_table')}
          />
        )}
      </DashboardContentTable>
    );
  };
}
