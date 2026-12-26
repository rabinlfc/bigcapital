import React from 'react';
import intl from 'react-intl-universal';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { ButtonLink, Card, DataTable, If } from '@/components';
import { useAppIntlContext } from '@/components/AppIntlProvider';
import { Align, TableStyle } from '@/constants';
import { NS } from '@/constants/classes';
import {
  handleViewTransactionDetail,
  hasTransactionDrawer,
  type TransactionReference,
} from '@/containers/FinancialStatements/utils/transactionDrawer';
import { useDrawerActions } from '@/hooks/state';
import { tableRowTypesToClassnames } from '@/utils';

export interface ContactTransactionsRow {
  cells: { value: string; key?: string }[];
  rowTypes?: string[];
  /** The transaction behind the row, absent from the balance rows. */
  meta?: Partial<TransactionReference>;
  children?: ContactTransactionsRow[];
}

interface ContactTransactionsTableProps {
  /** Rows of the transactions-by-customers/vendors report for one contact. */
  rows: ContactTransactionsRow[] | undefined;
  loading: boolean;
  /** Path of the full report, opened by the footer link. */
  reportPath: string;
  onReportLinkClick?: () => void;
}

/**
 * Returns the opening balance, transactions and closing balance rows of the
 * single contact in a transactions-by-contact report.
 * @param {ContactTransactionsRow[]} rows - Report rows, one per contact.
 * @returns {ContactTransactionsRow[]}
 */
export const getContactTransactionsRows = (
  rows: ContactTransactionsRow[] | undefined,
): ContactTransactionsRow[] => rows?.[0]?.children ?? [];

/**
 * Report cell order: date, account, transaction type, transaction number,
 * credit, debit, running balance.
 */
const getCellValue = (row: ContactTransactionsRow, index: number) =>
  row.cells?.[index]?.value ?? '';

/**
 * Joins the transaction type and number, e.g. "Bill #B-0001".
 * @param {ContactTransactionsRow} row
 * @returns {string}
 */
export const getTransactionLabel = (row: ContactTransactionsRow): string => {
  const type = getCellValue(row, 2);
  const number = getCellValue(row, 3);
  return [type, number && `#${number}`].filter(Boolean).join(' ');
};

/** Transaction label that opens the transaction's details over the drawer. */
function TransactionCell({
  value,
  row: { original },
}: {
  value: string;
  row: { original: ContactTransactionsRow };
}) {
  const { openDrawer } = useDrawerActions();
  const { referenceType, referenceId } = original.meta ?? {};

  if (!referenceType || !referenceId || !hasTransactionDrawer(referenceType)) {
    return <>{value}</>;
  }
  return (
    <TransactionLink
      type="button"
      title={value}
      onClick={() =>
        handleViewTransactionDetail({ referenceType, referenceId }, openDrawer)
      }
    >
      {value}
    </TransactionLink>
  );
}

const useContactTransactionsColumns = () =>
  React.useMemo(
    () => [
      {
        id: 'date',
        Header: intl.get('date'),
        accessor: 'cells[0].value',
        className: 'date',
        width: 95,
      },
      {
        id: 'transaction',
        Header: intl.get('transaction_type'),
        accessor: getTransactionLabel,
        Cell: TransactionCell,
        width: 130,
        textOverview: true,
      },
      {
        id: 'account',
        hideOnPhone: true,
        Header: intl.get('account_name'),
        accessor: 'cells[1].value',
        width: 120,
        textOverview: true,
      },
      {
        id: 'debit',
        Header: intl.get('debit'),
        accessor: 'cells[5].value',
        className: 'debit',
        width: 75,
        align: Align.Right,
        textOverview: true,
        money: true,
      },
      {
        id: 'credit',
        Header: intl.get('credit'),
        accessor: 'cells[4].value',
        className: 'credit',
        width: 75,
        align: Align.Right,
        textOverview: true,
        money: true,
      },
      {
        id: 'running_balance',
        hideOnPhone: true,
        Header: intl.get('running_balance'),
        accessor: 'cells[6].value',
        className: 'running_balance',
        width: 90,
        align: Align.Right,
        textOverview: true,
        money: true,
      },
    ],
    [],
  );

/**
 * Lists every transaction of a customer or vendor in its details drawer.
 */
export function ContactTransactionsTable({
  rows,
  loading,
  reportPath,
  onReportLinkClick,
}: ContactTransactionsTableProps) {
  const columns = useContactTransactionsColumns();
  const data = React.useMemo(() => getContactTransactionsRows(rows), [rows]);
  const { isRTL } = useAppIntlContext();

  return (
    <Card>
      <TransactionsDataTable
        columns={columns}
        data={data}
        loading={loading}
        rowClassNames={tableRowTypesToClassnames}
        noResults={intl.get('contact_drawer.no_transactions')}
        styleName={TableStyle.Constrant}
      />
      <If condition={data.length > 0}>
        <TableFooter>
          <Link to={reportPath} onClick={onReportLinkClick}>
            {isRTL ? '→' : '←'} {intl.get('view_more_transactions')}
          </Link>
        </TableFooter>
      </If>
    </Card>
  );
}

const TransactionsDataTable = styled(DataTable)`
  .table .tbody .tr.row_type {
    &--OPENING_BALANCE,
    &--CLOSING_BALANCE {
      font-weight: 500;

      /* The balance label spans the empty cells next to it. */
      .td.date,
      .td.date .cell-inner {
        overflow: visible;
        white-space: nowrap;
      }
    }
  }
`;

const TransactionLink = styled(ButtonLink)`
  max-width: 100%;
  padding: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: inherit;
  vertical-align: bottom;
`;

const TableFooter = styled.div`
  --x-border-color: var(--color-separator);

  .${NS}-dark & {
    --x-border-color: var(--color-dark-gray5);
  }
  padding: 6px 14px;
  display: block;
  border-top: 1px solid var(--x-border-color);
  border-bottom: 1px solid var(--x-border-color);
  font-size: 12px;
`;
