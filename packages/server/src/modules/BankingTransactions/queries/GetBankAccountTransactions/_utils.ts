import * as R from 'ramda';
import { BankTransactionStatus } from './_constants';

/**
 * Resolves the register and drawer actions from the same bank feed references.
 */
export function getBankTransactionFeedLink(
  categorizedFeedId?: number | null,
  matchedFeedId?: number | null,
) {
  if (categorizedFeedId != null) {
    return {
      status: BankTransactionStatus.Categorized,
      uncategorizedTransactionId: categorizedFeedId,
    };
  }
  if (matchedFeedId != null) {
    return {
      status: BankTransactionStatus.Matched,
      uncategorizedTransactionId: matchedFeedId,
    };
  }
  return {
    status: BankTransactionStatus.Manual,
    uncategorizedTransactionId: null,
  };
}

/**
 * Resolves the feed link of a ledger row on the given bank account. Both sides
 * of a transfer can be tied to their own feed, so the account's own link wins
 * over the link of the account on the other end.
 */
export function getAccountFeedLink(
  accountId: number,
  categorized: Array<{ id: number; accountId: number }> = [],
  matched: Array<{
    uncategorizedTransactionId: number;
    feedAccountId: number;
  }> = [],
) {
  const ownCategorized = categorized.find((t) => t.accountId === accountId);
  const ownMatched = matched.find((t) => t.feedAccountId === accountId);

  if (ownCategorized || ownMatched) {
    return getBankTransactionFeedLink(
      ownCategorized?.id,
      ownMatched?.uncategorizedTransactionId,
    );
  }
  return getBankTransactionFeedLink(
    categorized[0]?.id,
    matched[0]?.uncategorizedTransactionId,
  );
}

export const groupUncategorizedTransactions = (
  uncategorizedTransactions: any,
): Map<string, any> => {
  return new Map(
    R.toPairs(
      R.groupBy(
        (transaction: any) =>
          `${transaction.categorizeRefType}-${transaction.categorizeRefId}`,
        uncategorizedTransactions,
      ),
    ),
  );
};

export const groupMatchedBankTransactions = (
  uncategorizedTransactions: any,
): Map<string, any> => {
  return new Map(
    R.toPairs(
      R.groupBy(
        (transaction: any) =>
          `${transaction.referenceType}-${transaction.referenceId}`,
        uncategorizedTransactions,
      ),
    ),
  );
};

export const formatBankTransactionsStatus = (status) => {
  switch (status) {
    case 'categorized':
      return 'Categorized';
    case 'matched':
      return 'Matched';
    case 'manual':
      return 'Manual';
  }
};

export const getBankAccountTransactionsDefaultQuery = () => {
  return {
    pageSize: 50,
    page: 1,
    numberFormat: {
      precision: 2,
      divideOn1000: false,
      showZero: false,
      formatMoney: 'total',
      negativeFormat: 'mines',
    },
  };
};
