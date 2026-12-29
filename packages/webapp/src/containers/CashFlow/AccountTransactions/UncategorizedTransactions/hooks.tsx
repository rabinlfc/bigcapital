import {
  Button,
  Checkbox,
  Intent,
  PopoverInteractionKind,
  Position,
  Tag,
  Tooltip,
} from '@blueprintjs/core';
import { ArrowRightIcon, CopyIcon } from '@blueprintjs/icons/next';
import React from 'react';
import intl from 'react-intl-universal';
import {
  bankFeedReferenceColumn,
  createBankFeedColumns,
} from '../components/bankFeedColumns';
import styles from './AccountTransactionsUncategorizedTable.module.scss';
import type {
  PerfectMatchedTransactionsResponse,
  UncategorizedTransactionResponse,
} from '@bigcapital/sdk-ts';
import type { BP_TableProps } from '@bigcapitalhq/blueprintjs-react-table';
import { Box } from '@/components';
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
  id: number;
  date: string;
  deposit: number;
  withdrawal: number;
  isRecognized?: boolean;
  assignedCategoryFormatted?: string;
  assignedAccountName?: string;
  formattedDate?: string;
  formattedDepositAmount?: string;
  formattedWithdrawalAmount?: string;
  referenceNo?: string;
  description?: string;
  payee?: string;
  /** Set when an earlier feed line has the same date, amount and description. */
  isDuplicate?: boolean;
  duplicateOfId?: number | null;
};

/** Warns that the line repeats an already imported transaction. */
function DuplicateIndicator() {
  const label = intl.get('banking.duplicate.tooltip');
  return (
    <Tooltip
      interactionKind={PopoverInteractionKind.HOVER}
      position={Position.TOP}
      content={label}
    >
      <CopyIcon color={'var(--color-orange-500, #c87619)'} title={label} />
    </Tooltip>
  );
}

/** Shows the duplicate warning and the recognized category of a transaction. */
function statusAccessor(transaction: UncategorizedTransactionRow) {
  return (
    <Box style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {transaction.isDuplicate && <DuplicateIndicator />}
      {recognizedAccessor(transaction)}
    </Box>
  );
}

/**
 * Shows a recognized transaction's category and account in a tooltip.
 */
function recognizedAccessor(transaction: UncategorizedTransactionRow) {
  return transaction.isRecognized ? (
    <Tooltip
      interactionKind={PopoverInteractionKind.HOVER}
      position={Position.RIGHT}
      content={
        <Box>
          <span>{transaction.assignedCategoryFormatted}</span>
          <ArrowRightIcon
            color={'var(--color-label-secondary)'}
            size={12}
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
  PerfectMatchedTransactionsResponse[number]['match'] & {
    // Missing from the SDK type but returned by the server.
    referenceType?: string;
    transsactionTypeFormatted?: string;
  };

interface TransactionMatchButtonProps {
  match: PerfectMatchedTransaction;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}

/**
 * One-click match button of a transaction with a perfect invoice/bill/transfer match.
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
      content={[
        match.transsactionTypeFormatted,
        match.transactionNo || match.referenceNo,
        match.amountFormatted,
        match.dateFormatted,
      ]
        .filter(Boolean)
        .join(' · ')}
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

/**
 * Toggles one transaction in the multi-categorization panel.
 */
function TransactionSelectCheckbox({
  transactionId,
}: TransactionSelectCheckboxProps) {
  const addTransactionsToCategorizeSelected =
    useAddTransactionsToCategorizeSelected();

  const removeTransactionsToCategorizeSelected =
    useRemoveTransactionsToCategorizeSelected();

  const isTransactionSelected =
    useIsTransactionToCategorizeSelected(transactionId);

  /**
   * Adds or removes this transaction without changing the bulk exclusion selection.
   */
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.target.checked
      ? addTransactionsToCategorizeSelected(transactionId)
      : removeTransactionsToCategorizeSelected(transactionId);
  };

  return (
    <Checkbox
      large
      aria-label={`Categorize transaction ${transactionId}`}
      checked={isTransactionSelected}
      onChange={handleChange}
      className={styles.categorizeCheckbox}
    />
  );
}

interface UncategorizedTransactionsColumnsOptions {
  /** Perfect invoice/bill/transfer match keyed by uncategorized transaction id. */
  perfectMatches?: Map<number, PerfectMatchedTransaction>;
  /** Id of the transaction currently being matched, if any. */
  matchingTransactionId?: number | null;
  onMatch?: (
    transaction: UncategorizedTransactionRow,
    match: PerfectMatchedTransaction,
  ) => void;
}

/**
 * Retrieves the account's uncategorized transaction columns.
 */
export function useAccountUncategorizedTransactionsColumns({
  perfectMatches,
  matchingTransactionId = null,
  onMatch,
}: UncategorizedTransactionsColumnsOptions = {}) {
  const hasPerfectMatches = !!perfectMatches && perfectMatches.size > 0;

  // Keep the latest callback without re-creating the columns on each render.
  const onMatchRef = React.useRef(onMatch);
  onMatchRef.current = onMatch;
  return React.useMemo<BP_TableProps<UncategorizedTransactionRow>['columns']>(
    /**
     * Adds the reference, recognition status and optional categorization checkbox.
     */
    () => [
      ...createBankFeedColumns<UncategorizedTransactionRow>([
        bankFeedReferenceColumn,
        {
          accessorKey: 'isRecognized',
          id: 'status',
          header: intl.get('status'),
          size: 120,
          /**
           * Shows the category hint for a recognized transaction.
           */
          cell: ({ row }) => statusAccessor(row.original),
        },
        ...(hasPerfectMatches
          ? [
              {
                id: 'match',
                header: intl.get('banking.label.match'),
                size: 90,
                enableResizing: false,
                meta: { textAlign: 'center' as const },
                /** One-click match to the transaction's perfect invoice/bill/transfer match. */
                cell: ({
                  row,
                }: {
                  row: { original: UncategorizedTransactionRow };
                }) => {
                  const transaction = row.original;
                  const match = perfectMatches?.get(transaction.id);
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
              },
            ]
          : []),
      ]),
      {
        id: 'categorize_include',
        size: 40,
        enableResizing: false,
        meta: { textAlign: 'center' },
        /**
         * Selects a transaction for the open categorization panel.
         */
        cell: ({ row }) => (
          <TransactionSelectCheckbox transactionId={row.original.id} />
        ),
      },
    ],
    [hasPerfectMatches, perfectMatches, matchingTransactionId],
  );
}
