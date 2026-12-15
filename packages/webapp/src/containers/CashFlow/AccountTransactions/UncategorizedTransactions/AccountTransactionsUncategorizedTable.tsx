import { Intent } from '@blueprintjs/core';
import clsx from 'classnames';
import * as FF from 'fp-ts/function';
import React from 'react';
import { withBanking } from '../../withBanking';
import { withBankingActions } from '../../withBankingActions';
import { useAccountTransactionsContext } from '../AccountTransactionsProvider';
import { useAccountUncategorizedTransactionsContext } from '../AllTransactionsUncategorizedBoot';
import { BankAccountDataTable } from '../components/BankAccountDataTable';
import styles from './AccountTransactionsUncategorizedTable.module.scss';
import { ActionsMenu } from './components';
import { useAccountUncategorizedTransactionsColumns } from './hooks';
import type {
  PerfectMatchedTransaction,
  UncategorizedTransactionRow,
} from './hooks';
import type { WithBankingProps } from '../../withBanking';
import type { WithBankingActionsProps } from '../../withBankingActions';
import type { MatchTransactionBody } from '@bigcapital/sdk-ts';
import {
  TableFastCell,
  TableSkeletonRows,
  TableSkeletonHeader,
  TableVirtualizedListRows,
  AppToaster,
} from '@/components';
import { isSmallTableSize, TABLES } from '@/constants/tables';
import { useMemorizedColumnsWidths } from '@/hooks';
import {
  useExcludeUncategorizedTransaction,
  useGetBankTransactionsPerfectMatches,
  useMatchUncategorizedTransaction,
} from '@/hooks/query/banking';

interface AccountTransactionsDataTableProps
  extends Pick<
      WithBankingProps,
      'openMatchingTransactionAside' | 'enableMultipleCategorization'
    >,
    Pick<
      WithBankingActionsProps,
      | 'setUncategorizedTransactionsSelected'
      | 'addTransactionsToCategorizeSelected'
      | 'setTransactionsToCategorizeSelected'
    > {}

/**
 * Account transactions data table.
 */
function AccountTransactionsDataTable({
  // #withBanking
  enableMultipleCategorization,

  // #withBankingActions
  setUncategorizedTransactionsSelected,
  addTransactionsToCategorizeSelected,
  setTransactionsToCategorizeSelected,
}: AccountTransactionsDataTableProps) {
  const { scrollableRef, cashflowTransactionsSettings } =
    useAccountTransactionsContext();
  const cashflowTansactionsTableSize =
    cashflowTransactionsSettings?.tableSize as string | undefined;

  // Retrieve list context.
  const {
    uncategorizedTransactions,
    isUncategorizedTransactionsLoading,
    isUncategorizedTransactionFetching,
  } = useAccountUncategorizedTransactionsContext();

  const { mutateAsync: excludeTransaction } =
    useExcludeUncategorizedTransaction();

  const { mutateAsync: matchTransaction } = useMatchUncategorizedTransaction();
  const [matchingTransactionId, setMatchingTransactionId] = React.useState<
    number | null
  >(null);

  // Retrieve the perfect invoice/bill match of the loaded transactions.
  const transactionIds = React.useMemo(
    () =>
      ((uncategorizedTransactions || []) as UncategorizedTransactionRow[])
        .map((t) => t.id)
        .filter((id): id is number => id != null),
    [uncategorizedTransactions],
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

  // Matches the transaction to its perfect invoice/bill match.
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
          referenceType: match.transactionType,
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

  // Retrieve table columns.
  const columns = useAccountUncategorizedTransactionsColumns({
    perfectMatches,
    matchingTransactionId,
    onMatch: handleMatchTransaction,
  });

  // Local storage memorizing columns widths.
  const [initialColumnsWidths, , handleColumnResizing] =
    useMemorizedColumnsWidths(TABLES.UNCATEGORIZED_BANK_TRANSACTION);

  // Handle cell click.
  const handleCellClick = (cell: {
    row: { original: UncategorizedTransactionRow };
  }) => {
    const id = cell.row.original.id;
    if (id == null) return;
    if (enableMultipleCategorization) {
      addTransactionsToCategorizeSelected(id);
    } else {
      setTransactionsToCategorizeSelected([id]);
    }
  };
  // Handles categorize button click.
  const handleCategorizeBtnClick = (
    transaction: UncategorizedTransactionRow,
  ) => {
    if (transaction.id == null) return;
    setTransactionsToCategorizeSelected([transaction.id]);
  };
  // handles table selected rows change.
  const handleSelectedRowsChange = React.useCallback(
    (selected: Array<{ original: UncategorizedTransactionRow }>) => {
      const transactionIds =
        selected
          ?.map((r) => r.original.id)
          .filter((id): id is number => id != null) ?? [];
      setUncategorizedTransactionsSelected(transactionIds);
    },
    [setUncategorizedTransactionsSelected],
  );
  // Handle exclude transaction.
  const handleExcludeTransaction = (
    transaction: UncategorizedTransactionRow,
  ) => {
    if (transaction.id == null) return;
    excludeTransaction(transaction.id)
      .then(() => {
        AppToaster.show({
          intent: Intent.SUCCESS,
          message: 'The bank transaction has been excluded successfully.',
        });
      })
      .catch(() => {
        AppToaster.show({
          intent: Intent.DANGER,
          message: 'Something went wrong.',
        });
      });
  };

  return (
    <BankAccountDataTable
      noInitialFetch={true}
      columns={columns}
      data={uncategorizedTransactions || []}
      sticky={true}
      selectionColumn={true}
      loading={isUncategorizedTransactionsLoading}
      headerLoading={isUncategorizedTransactionsLoading}
      progressBarLoading={isUncategorizedTransactionFetching}
      expandColumnSpace={1}
      expandToggleColumn={2}
      selectionColumnWidth={45}
      TableCellRenderer={TableFastCell}
      TableLoadingRenderer={TableSkeletonRows}
      TableRowsRenderer={TableVirtualizedListRows}
      TableHeaderSkeletonRenderer={TableSkeletonHeader}
      ContextMenu={ActionsMenu}
      onCellClick={handleCellClick}
      // #TableVirtualizedListRows props.
      vListrowHeight={isSmallTableSize(cashflowTansactionsTableSize) ? 34 : 40}
      vListOverscanRowCount={0}
      initialColumnsWidths={initialColumnsWidths}
      onColumnResizing={handleColumnResizing}
      noResults={
        'There is no uncategorized transactions in the current account.'
      }
      payload={{
        onExclude: handleExcludeTransaction,
        onCategorize: handleCategorizeBtnClick,
      }}
      onSelectedRowsChange={handleSelectedRowsChange}
      windowScrollerProps={{ scrollElement: scrollableRef }}
      className={clsx(styles.table, {
        [styles.showCategorizeColumn]: enableMultipleCategorization,
      })}
    />
  );
}

export const AccountTransactionsUncategorizedTable = FF.pipe(
  AccountTransactionsDataTable,
  withBanking(
    ({ openMatchingTransactionAside, enableMultipleCategorization }) => ({
      openMatchingTransactionAside,
      enableMultipleCategorization,
    }),
  ),
  withBankingActions,
);
