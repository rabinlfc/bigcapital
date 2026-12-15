import {
  Button,
  Checkbox,
  Classes,
  Intent,
  PopoverInteractionKind,
  Position,
  Tag,
  Tooltip,
} from '@blueprintjs/core';
import clsx from 'classnames';
import React from 'react';
import intl from 'react-intl-universal';
import styles from './AccountTransactionsUncategorizedTable.module.scss';
import type { DataTableColumn } from '@/components/Datatable/types';
import type {
  PerfectMatchedTransactionsResponse,
  UncategorizedTransactionResponse,
} from '@bigcapital/sdk-ts';
import { Box, Icon } from '@/components';
import {
  useAddTransactionsToCategorizeSelected,
  useIsTransactionToCategorizeSelected,
  useRemoveTransactionsToCategorizeSelected,
} from '@/hooks/state/banking';

/**
 * `UncategorizedTransactionResponse` SDK type is loosely defined (OpenAPI
 * response schema is empty). Surface fields the runtime actually sends.
 */
export type UncategorizedTransactionRow = UncategorizedTransactionResponse & {
  id?: number;
  isRecognized?: boolean;
  assignedCategoryFormatted?: string;
  assignedAccountName?: string;
  formattedDate?: string;
  formattedDepositAmount?: string;
  formattedWithdrawalAmount?: string;
  referenceNo?: string;
  description?: string;
  payee?: string;
};

function statusAccessor(transaction: UncategorizedTransactionRow) {
  return transaction.isRecognized ? (
    <Tooltip
      interactionKind={PopoverInteractionKind.HOVER}
      position={Position.RIGHT}
      content={
        <Box>
          <span>{transaction.assignedCategoryFormatted}</span>
          <Icon
            icon={'arrowRight'}
            color={'#8F99A8'}
            iconSize={12}
            style={{ marginLeft: 8, marginRight: 8 }}
          />
          <span>{transaction.assignedAccountName}</span>
        </Box>
      }
    >
      <Box>
        <Tag intent={Intent.SUCCESS} interactive>
          Recognized
        </Tag>
      </Box>
    </Tooltip>
  ) : null;
}

export type PerfectMatchedTransaction =
  PerfectMatchedTransactionsResponse[number]['match'];

interface TransactionMatchButtonProps {
  match: PerfectMatchedTransaction;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}

/**
 * One-click match button of a transaction with a perfect invoice/bill match.
 */
function TransactionMatchButton({
  match,
  loading,
  disabled,
  onClick,
}: TransactionMatchButtonProps) {
  const handleClick = (event: React.MouseEvent) => {
    // Prevent the row click from opening the categorize aside.
    event.stopPropagation();
    onClick();
  };
  return (
    <Tooltip
      interactionKind={PopoverInteractionKind.HOVER}
      position={Position.TOP}
      content={`${match.transactionNo || match.referenceNo || ''} · ${
        match.amountFormatted
      } · ${match.dateFormatted}`}
    >
      <Button
        small
        outlined
        intent={Intent.PRIMARY}
        loading={loading}
        disabled={disabled}
        onClick={handleClick}
      >
        {intl.get('banking.label.match')}
      </Button>
    </Tooltip>
  );
}

interface TransactionSelectCheckboxProps {
  transactionId: number;
}

function TransactionSelectCheckbox({
  transactionId,
}: TransactionSelectCheckboxProps) {
  const addTransactionsToCategorizeSelected =
    useAddTransactionsToCategorizeSelected();

  const removeTransactionsToCategorizeSelected =
    useRemoveTransactionsToCategorizeSelected();

  const isTransactionSelected =
    useIsTransactionToCategorizeSelected(transactionId);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.target.checked
      ? addTransactionsToCategorizeSelected(transactionId)
      : removeTransactionsToCategorizeSelected(transactionId);
  };

  return (
    <Checkbox
      large
      checked={isTransactionSelected}
      onChange={handleChange}
      className={styles.categorizeCheckbox}
    />
  );
}

interface UncategorizedTransactionsColumnsOptions {
  /** Perfect invoice/bill match keyed by uncategorized transaction id. */
  perfectMatches?: Map<number, PerfectMatchedTransaction>;
  /** Id of the transaction currently being matched, if any. */
  matchingTransactionId?: number | null;
  onMatch?: (
    transaction: UncategorizedTransactionRow,
    match: PerfectMatchedTransaction,
  ) => void;
}

/**
 * Retrieve account uncategorized transctions table columns.
 */
export function useAccountUncategorizedTransactionsColumns({
  perfectMatches,
  matchingTransactionId = null,
  onMatch,
}: UncategorizedTransactionsColumnsOptions = {}): DataTableColumn<UncategorizedTransactionRow>[] {
  const hasPerfectMatches = !!perfectMatches && perfectMatches.size > 0;

  // Keep the latest callback without re-creating the columns on each render.
  const onMatchRef = React.useRef(onMatch);
  onMatchRef.current = onMatch;

  const matchColumn: DataTableColumn<UncategorizedTransactionRow> | null =
    React.useMemo(
      () =>
        hasPerfectMatches
          ? {
              id: 'match',
              Header: intl.get('banking.label.match'),
              accessor: (transaction: UncategorizedTransactionRow) => {
                const match =
                  transaction.id != null
                    ? perfectMatches?.get(transaction.id)
                    : undefined;
                if (!match) return null;

                return (
                  <TransactionMatchButton
                    match={match}
                    loading={matchingTransactionId === transaction.id}
                    disabled={
                      matchingTransactionId != null &&
                      matchingTransactionId !== transaction.id
                    }
                    onClick={() => onMatchRef.current?.(transaction, match)}
                  />
                );
              },
              width: 40,
              align: 'center',
            }
          : null,
      [hasPerfectMatches, perfectMatches, matchingTransactionId],
    );

  return React.useMemo(
    () => [
      {
        id: 'date',
        Header: intl.get('date'),
        accessor: 'formattedDate',
        width: 40,
        clickable: true,
        textOverview: true,
      },
      {
        id: 'description',
        Header: 'Description',
        accessor: 'description',
        width: 160,
        textOverview: true,
        clickable: true,
        className: clsx(Classes.TEXT_MUTED),
      },
      {
        id: 'payee',
        Header: 'Payee',
        accessor: 'payee',
        width: 60,
        clickable: true,
        textOverview: true,
      },
      {
        id: 'reference_number',
        Header: 'Ref.#',
        accessor: 'referenceNo',
        width: 50,
        clickable: true,
        textOverview: true,
      },
      {
        id: 'status',
        Header: 'Status',
        accessor: statusAccessor,
      },
      ...(matchColumn ? [matchColumn] : []),
      {
        id: 'deposit',
        Header: intl.get('banking.label.deposit'),
        accessor: 'formattedDepositAmount',
        align: 'right',
        width: 40,
        textOverview: true,
        clickable: true,
        money: true,
      },
      {
        id: 'withdrawal',
        Header: intl.get('banking.label.withdrawal'),
        accessor: 'formattedWithdrawalAmount',
        width: 40,
        textOverview: true,
        align: 'right',
        clickable: true,
        money: true,
      },
      {
        id: 'categorize_include',
        Header: '',
        accessor: (value: UncategorizedTransactionRow) => (
          <TransactionSelectCheckbox transactionId={value.id ?? 0} />
        ),
        width: 20,
        minWidth: 20,
        maxWidth: 20,
        align: 'right',
        className: 'categorize_include selection-checkbox',
      },
    ],
    [matchColumn],
  );
}
