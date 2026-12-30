import { transformTableStateToQuery } from '@/utils';

export const transformAccountsStateToQuery = (
  tableState: { inactiveMode?: boolean } & Record<string, unknown>,
) => {
  return {
    ...transformTableStateToQuery(tableState),
    inactiveMode: tableState.inactiveMode,
  };
};

/**
 * Path of the bank feed lines that are waiting to be categorized, which are
 * what the accounts are opened for.
 */
export const getUncategorizedTransactionsPath = (accountId: number) =>
  `/bank-accounts/${accountId}/transactions?filter=uncategorized`;
