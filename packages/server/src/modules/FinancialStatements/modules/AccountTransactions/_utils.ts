import type { AccountTransaction } from '@/modules/Accounts/models/AccountTransaction.model';

/** The ledger stores the amounts as DECIMAL(13, 3). */
const LEDGER_SCALE = 1_000;

/**
 * Retrieves the amount the entry adds to its account, so it's negative for a
 * vendor credit on an expense account.
 * @param {AccountTransaction} entry
 * @returns {number}
 */
export const getEntryAmount = ({
  account,
  credit,
  debit,
}: Pick<AccountTransaction, 'account' | 'credit' | 'debit'>): number => {
  const amount = Number(debit ?? 0) - Number(credit ?? 0);

  // Avoids the negative zero.
  return (account.accountNormal === 'credit' ? -amount : amount) || 0;
};

/**
 * Sums the amounts at the ledger precision, without the floating point error
 * of adding up many of them.
 * @param {{ amount: number }[]} entries
 * @returns {number}
 */
export const sumAmounts = (entries: { amount: number }[]): number =>
  entries.reduce(
    (sum, { amount }) => sum + Math.round(amount * LEDGER_SCALE),
    0,
  ) / LEDGER_SCALE;
