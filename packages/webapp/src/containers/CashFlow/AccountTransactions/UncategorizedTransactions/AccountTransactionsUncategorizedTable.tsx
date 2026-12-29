import { Intent } from '@blueprintjs/core';
import * as FF from 'fp-ts/function';
import React from 'react';
import { withBanking } from '../../withBanking';
import { withBankingActions } from '../../withBankingActions';
import { useAccountUncategorizedTransactionsContext } from '../AllTransactionsUncategorizedBoot';
import { BankFeedTable } from '../components/BankFeedTable';
import { useBankFeedSelection } from '../components/useBankFeedSelection';
import { ActionsMenu } from './components';
import { useAccountUncategorizedTransactionsColumns } from './hooks';
import type {
  PerfectMatchedTransaction,
  UncategorizedTransactionRow,
} from './hooks';
import type { WithBankingProps } from '../../withBanking';
import type { WithBankingActionsProps } from '../../withBankingActions';
import type { MatchTransactionBody } from '@bigcapital/sdk-ts';
import { AppToaster } from '@/components';
import { getRowId } from '@/components/Datatable/blueprintTable';
import {
  useExcludeUncategorizedTransaction,
  useGetBankTransactionsPerfectMatches,
  useMatchUncategorizedTransaction,
} from '@/hooks/query/banking';

interface AccountTransactionsDataTableProps
  extends Pick<
      WithBankingProps,
      'uncategorizedTransationsIdsSelected' | 'enableMultipleCategorization'
    >,
    Pick<
      WithBankingActionsProps,
      | 'setUncategorizedTransactionsSelected'
      | 'addTransactionsToCategorizeSelected'
      | 'setTransactionsToCategorizeSelected'
    > {}

/**
 * Renders the uncategorized bank feed with independent exclusion and categorization selections.
 */
function AccountTransactionsDataTable({
  // #withBanking
  enableMultipleCategorization,
  uncategorizedTransationsIdsSelected: selectedIds,

  // #withBankingActions
  setUncategorizedTransactionsSelected,
  addTransactionsToCategorizeSelected,
  setTransactionsToCategorizeSelected,
}: AccountTransactionsDataTableProps) {
  // Retrieve list context.
  const {
    uncategorizedTransactions: data,
    isUncategorizedTransactionsLoading: loading,
    isUncategorizedTransactionFetching: fetching,
  } = useAccountUncategorizedTransactionsContext();

  const { mutateAsync: excludeTransaction } =
    useExcludeUncategorizedTransaction();

  const { mutateAsync: matchTransaction } = useMatchUncategorizedTransaction();
  const [matchingTransactionId, setMatchingTransactionId] = React.useState<
    number | null
  >(null);

  // Retrieve the perfect invoice/bill/transfer match of the loaded transactions.
  const transactionIds = React.useMemo(
    () =>
      ((data || []) as UncategorizedTransactionRow[])
        .map((t) => t.id)
        .filter((id): id is number => id != null),
    [data],
  );
  const { data: perfectMatchesData } =
    useGetBankTransactionsPerfectMatches(transactionIds);

  const perfectMatches = React.useMemo(
    () =>
      new Map<number, PerfectMatchedTransaction>(
        (perfectMatchesData || []).map((item) => [
          item.uncategorizedTransactionId,
          item.match,
        ]),
      ),
    [perfectMatchesData],
  );

  // Matches the transaction to its perfect invoice/bill/transfer match.
  const handleMatchTransaction = (
    transaction: UncategorizedTransactionRow,
    match: PerfectMatchedTransaction,
  ) => {
    if (transaction.id == null || matchingTransactionId != null) return;
    setMatchingTransactionId(transaction.id);

    // SDK `MatchTransactionBody.matchedTransactions` is typed as `string[]`
    // but the schema example and runtime expect objects.
    const body = {
      uncategorizedTransactions: [transaction.id],
      matchedTransactions: [
        {
          referenceType: match.referenceType ?? match.transactionType,
          referenceId: match.transactionId,
        },
      ],
    } as unknown as MatchTransactionBody;

    matchTransaction(body)
      .then(() => {
        AppToaster.show({
          intent: Intent.SUCCESS,
          message: 'The bank transaction has been matched successfully.',
        });
      })
      .catch(() => {
        AppToaster.show({
          intent: Intent.DANGER,
          message: 'Something went wrong.',
        });
      })
      .finally(() => setMatchingTransactionId(null));
  };

  // Keep column widths stable when the categorization panel opens.
  const columns = useAccountUncategorizedTransactionsColumns({
    perfectMatches,
    matchingTransactionId,
    onMatch: handleMatchTransaction,
  });

  // Handle table selection changes separately from the categorization checkboxes.
  const selection = useBankFeedSelection(
    data,
    selectedIds,
    setUncategorizedTransactionsSelected,
  );

  /**
   * Handles the Categorize menu action for a single transaction.
   */
  const handleCategorize = (transaction: UncategorizedTransactionRow) => {
    setTransactionsToCategorizeSelected([transaction.id]);
  };

  /**
   * Adds the clicked row to multi-select or opens its single transaction form.
   */
  const handleTransactionClick = (transaction: UncategorizedTransactionRow) => {
    if (enableMultipleCategorization) {
      addTransactionsToCategorizeSelected(transaction.id);
    } else {
      handleCategorize(transaction);
    }
  };

  /**
   * Excludes a transaction and reports the result to the user.
   */
  const handleExcludeTransaction = async (
    transaction: UncategorizedTransactionRow,
  ) => {
    try {
      await excludeTransaction(transaction.id);
      AppToaster.show({
        intent: Intent.SUCCESS,
        message: 'The bank transaction has been excluded successfully.',
      });
    } catch {
      AppToaster.show({
        intent: Intent.DANGER,
        message: 'Something went wrong.',
      });
    }
  };

  const actions = {
    onExclude: handleExcludeTransaction,
    onCategorize: handleCategorize,
  };

  /**
   * Provides the actions for the right-clicked transaction.
   */
  const renderMenu = (row: { original: UncategorizedTransactionRow }) => (
    <ActionsMenu row={row} payload={actions} />
  );

  return (
    <BankFeedTable<UncategorizedTransactionRow>
      feed="uncategorized"
      columns={columns}
      data={data}
      getRowId={getRowId}
      loading={loading}
      fetching={fetching}
      columnVisibility={{ categorize_include: enableMultipleCategorization }}
      {...selection}
      onTransactionClick={handleTransactionClick}
      renderMenu={renderMenu}
      noResults="There are no uncategorized transactions in the current account."
    />
  );
}

export const AccountTransactionsUncategorizedTable = FF.pipe(
  AccountTransactionsDataTable,
  withBanking(
    /**
     * Reads the two independent selection modes for this table.
     */
    ({
      uncategorizedTransationsIdsSelected,
      enableMultipleCategorization,
    }) => ({
      uncategorizedTransationsIdsSelected,
      enableMultipleCategorization,
    }),
  ),
  withBankingActions,
);
