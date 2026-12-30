import { useMemo } from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { getReportCellTestId, getReportRowTestId } from '../reportTestIds';
import {
  handleViewTransactionDetail,
  hasTransactionDrawer,
} from '../utils/transactionDrawer';
import type { DataTableColumn } from '@/components/Datatable/types';
import type { AccountTransactionsReportResponse } from '@bigcapital/sdk-ts';
import type { CellProps } from 'react-table';
import {
  ButtonLink,
  ReportDataTable,
  TableVirtualizedListRows,
} from '@/components';
import { Align, TableStyle } from '@/constants';
import { useDrawerActions } from '@/hooks/state/dashboard';
import { tableRowTypesToClassnames } from '@/utils';

/** Columns that small screens show first. */
const SMALL_SCREEN_KEYS = ['amount', 'contactName'];

type Transaction = AccountTransactionsReportResponse['transactions'][number];

type TransactionRow = Partial<Omit<Transaction, 'id'>> & {
  id: string;
  rowTypes: string[];
};

/**
 * Links the transaction to its details, e.g. the bill or invoice drawer.
 */
function TransactionCell({
  row,
  value,
}: CellProps<TransactionRow, TransactionRow['transactionNumber']>) {
  const { openDrawer } = useDrawerActions();
  const { referenceType, referenceId } = row.original;

  if (
    !value ||
    !referenceType ||
    !referenceId ||
    !hasTransactionDrawer(referenceType)
  ) {
    return <>{value}</>;
  }
  return (
    <TransactionLink
      type="button"
      onClick={() =>
        handleViewTransactionDetail({ referenceType, referenceId }, openDrawer)
      }
    >
      {value}
    </TransactionLink>
  );
}

/**
 * Builds the columns, with the account only if there are sub-accounts.
 */
const getColumns = (
  withAccount: boolean,
): DataTableColumn<TransactionRow>[] => [
  {
    id: 'date',
    Header: intl.get('date'),
    accessor: 'formattedDate',
    width: 120,
    textOverview: true,
  },
  {
    id: 'transactionType',
    Header: intl.get('transaction_type'),
    accessor: 'transactionType',
    width: 140,
    textOverview: true,
  },
  {
    id: 'transactionNumber',
    Header: intl.get('transaction_number'),
    accessor: 'transactionNumber',
    Cell: TransactionCell,
    width: 150,
    textOverview: true,
  },
  {
    id: 'contactName',
    Header: intl.get('report.account_transactions.contact'),
    accessor: 'contactName',
    width: 200,
    textOverview: true,
  },
  ...(withAccount
    ? [
        {
          id: 'accountName',
          Header: intl.get('account'),
          accessor: 'accountName',
          width: 170,
          textOverview: true,
        } as const,
      ]
    : []),
  {
    id: 'description',
    Header: intl.get('description'),
    accessor: 'description',
    width: 220,
    textOverview: true,
  },
  {
    id: 'amount',
    Header: intl.get('amount'),
    accessor: 'formattedAmount',
    width: 140,
    align: Align.Right,
    money: true,
  },
];

interface AccountTransactionsReportTableProps {
  report: AccountTransactionsReportResponse;
}

/**
 * Table of the account's transactions that ends with their total.
 */
export function AccountTransactionsReportTable({
  report: { account, transactions, formattedTotal },
}: AccountTransactionsReportTableProps) {
  const withAccount = transactions.some(
    ({ accountName }) => accountName !== account.name,
  );
  const columns = useMemo(() => getColumns(withAccount), [withAccount]);

  const rows = useMemo<TransactionRow[]>(() => {
    if (transactions.length === 0) return [];

    return [
      ...transactions.map((transaction) => ({
        ...transaction,
        id: `entry-${transaction.id}`,
        rowTypes: ['TRANSACTION'],
        transactionNumber:
          transaction.transactionNumber || `#${transaction.referenceId}`,
      })),
      {
        id: 'total',
        rowTypes: ['TOTAL'],
        formattedDate: intl.get('total'),
        formattedAmount: formattedTotal,
      },
    ];
  }, [transactions, formattedTotal]);

  return (
    <TransactionsDataTable
      columns={columns}
      data={rows}
      rowClassNames={tableRowTypesToClassnames}
      rowTestId={getReportRowTestId('account-transactions')}
      cellTestId={getReportCellTestId('account-transactions')}
      noResults={intl.get('report.account_transactions.empty')}
      disableSortBy
      sticky
      virtualizedRows
      TableRowsRenderer={TableVirtualizedListRows}
      vListrowHeight={28}
      vListOverscanRowCount={2}
      smallScreenKeys={SMALL_SCREEN_KEYS}
      styleName={TableStyle.Constrant}
    />
  );
}

const TransactionLink = styled(ButtonLink)`
  padding: 0;
  font: inherit;

  &:focus-visible {
    text-decoration: underline;
  }
`;

const TransactionsDataTable = styled(ReportDataTable)`
  .table .tbody .tr:not(.no-results) .td {
    padding-block: 0.2rem;
  }

  .table .tbody .tr.row_type--TOTAL .td {
    font-weight: 500;
    border-top: 1px solid var(--color-datatable-constrant-cell-border);
    border-bottom: 4px double var(--color-datatable-constrant-cell-border);
  }
`;
