import React from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { useAccountDrawerTableOptionsContext } from './AccountDrawerTableOptionsProvider';
import type { AccountTransactionsList } from '@bigcapital/sdk-ts';
import type { CellProps } from 'react-table';
import { ButtonLink } from '@/components';
import {
  handleViewTransactionDetail,
  hasTransactionDrawer,
} from '@/containers/FinancialStatements/utils/transactionDrawer';
import { useDrawerActions } from '@/hooks/state';

/**
 * Transaction type that opens the details of the transaction, e.g. the bill.
 */
function TransactionTypeCell({
  row,
  value,
}: CellProps<AccountTransactionsList[number], string>) {
  const { openDrawer } = useDrawerActions();
  const { transactionType, transactionId } = row.original;

  if (!transactionId || !hasTransactionDrawer(transactionType)) {
    return <>{value}</>;
  }
  return (
    <TransactionLink
      type="button"
      onClick={() =>
        handleViewTransactionDetail(
          { referenceType: transactionType, referenceId: transactionId },
          openDrawer,
        )
      }
    >
      {value}
    </TransactionLink>
  );
}

const TransactionLink = styled(ButtonLink)`
  padding: 0;
  font: inherit;
  text-decoration: underline;
`;

/**
 * Retrieve entries columns of read-only account view.
 */
export const useAccountReadEntriesColumns = () => {
  const { isFCYCurrencyType } = useAccountDrawerTableOptionsContext();

  return React.useMemo(
    () => [
      {
        Header: intl.get('transaction_date'),
        accessor: 'formattedDate',
        width: 110,
        textOverview: true,
      },
      {
        Header: intl.get('transaction_type'),
        accessor: 'transactionTypeFormatted',
        Cell: TransactionTypeCell,
        width: 100,
        textOverview: true,
      },
      {
        Header: intl.get('contact'),
        accessor: 'contactName',
        hideOnPhone: true,
        width: 140,
        textOverview: true,
      },
      {
        Header: intl.get('debit'),
        accessor: isFCYCurrencyType ? 'formattedFcDebit' : 'formattedDebit',
        width: 80,
        className: 'debit',
        align: 'right',
        textOverview: true,
      },
      {
        Header: intl.get('credit'),
        accessor: isFCYCurrencyType ? 'formattedFcCredit' : 'formattedCredit',
        width: 80,
        className: 'credit',
        align: 'right',
        textOverview: true,
      },
    ],
    [isFCYCurrencyType],
  );
};
