import type { Account } from '@/modules/Accounts/models/Account.model';

/**
 * Net change the ledger entries make to the account's statement balance.
 *
 * Statements of credit cards show the amount owed, so charges (credits)
 * increase the balance and payments (debits) reduce it.
 */
export function getReconciliationMovement(
  account: Pick<Account, 'accountNormal'>,
  entries: { debit?: number | null; credit?: number | null }[],
): number {
  const netDebit = entries.reduce(
    (total, { debit, credit }) =>
      total + (Number(debit ?? 0) - Number(credit ?? 0)),
    0,
  );
  // Subtract rather than negate, so an empty list gives 0 and not -0.
  return account.accountNormal === 'credit' ? 0 - netDebit : netDebit;
}
