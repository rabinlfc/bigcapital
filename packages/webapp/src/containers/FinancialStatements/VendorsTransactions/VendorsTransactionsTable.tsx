import React, { useMemo } from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { getReportRowTestId } from '../reportTestIds';
import { useVendorsTransactionsColumns } from './components';
import { useVendorsTransactionsContext } from './VendorsTransactionsProvider';
import { FinancialSheet, ReportDataTable } from '@/components';
import { TableStyle } from '@/constants';
import { defaultExpanderReducer, tableRowTypesToClassnames } from '@/utils';

/** Columns that small screens show first. */
const SMALL_SCREEN_KEYS = [
  'cells[6].value', // Running balance
  'cells[5].value', // Debit
  'cells[4].value', // Credit
];

interface VendorsTransactionsTableProps {
  companyName: any;
}

/**
 * Vendors transactions table.
 */

export function VendorsTransactionsTable({
  // #ownProps
  companyName,
}: VendorsTransactionsTableProps) {
  // Vendor transactions context.
  const { vendorsTransactions } = useVendorsTransactionsContext();

  const table = (vendorsTransactions as any)?.table;
  const meta = (vendorsTransactions as any)?.meta;

  // Retrieve vendor transactions table columns.
  const columns = useVendorsTransactionsColumns();

  const expandedRows = useMemo(
    () => defaultExpanderReducer(table?.rows, 5),
    [table?.rows],
  );

  return (
    <FinancialSheet
      companyName={companyName}
      sheetType={intl.get('vendors_transactions')}
      dateText={meta?.formattedDateRange ?? meta?.formattedAsDate}
      fullWidth={true}
    >
      <VendorsTransactionsDataTable
        columns={columns}
        data={table?.rows}
        rowClassNames={tableRowTypesToClassnames}
        rowTestId={getReportRowTestId('vendors-transactions')}
        noInitialFetch={true}
        expandable={true}
        expanded={expandedRows}
        expandToggleColumn={1}
        expandColumnSpace={0.8}
        sticky={true}
        smallScreenKeys={SMALL_SCREEN_KEYS}
        styleName={TableStyle.Constrant}
      />
    </FinancialSheet>
  );
}

const VendorsTransactionsDataTable = styled(ReportDataTable)`
  --color-table-border-left-color: var(--color-separator);
  --color-table-customer-border-color: var(--color-separator);

  .table {
    .tbody {
      .tr .td {
        padding-top: 0.2rem;
        padding-bottom: 0.2rem;
      }
      .tr:not(.no-results) .td:not(:first-of-type) {
        border-left: 1px solid var(--color-table-border-left-color);
      }
      .tr:last-child .td {
        border-bottom-width: 1px;
      }
      .tr.row_type {
        &--VENDOR {
          .td {
            &.vendor_name {
              font-weight: 500;
            }
          }
          &:not(:first-child).is-expanded .td {
            border-top: 1px solid var(--color-table-customer-border-color);
          }
        }
        &--OPENING_BALANCE,
        &--CLOSING_BALANCE {
          font-weight: 500;
        }
        &--VENDOR {
          &.is-expanded {
            .td.running_balance .cell-inner {
              display: none;
            }
          }
          &:not(:first-child).is-expanded .td {
            border-top: 1px solid var(--color-table-customer-border-color);
          }
        }
        &--VENDOR:last-child {
          .td {
            border-bottom: 1px solid var(--color-table-customer-border-color);
          }
        }
      }
    }
  }
`;
