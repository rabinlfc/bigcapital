import type { BankingAccountsListResponse } from '@bigcapital/sdk-ts';
import { ACCOUNT_TYPE } from '@/constants/accountTypes';

export type BankingAccount = BankingAccountsListResponse[number];

export type AccountCardKind = 'bank' | 'credit' | 'trade';

export type AccountCardStatus =
  | { type: 'balanced' }
  | { type: 'pending'; count: number }
  | { type: 'different' }
  | { type: 'clear' };

const kindOrder: AccountCardKind[] = ['bank', 'credit', 'trade'];

const tradeNamePattern = /\b(trade|trading|barter)\b/i;

/** Barter exchanges have no account type; they are feedless banks named so. */
export function getAccountCardKind(account: BankingAccount): AccountCardKind {
  if (account.accountType === ACCOUNT_TYPE.CREDIT_CARD) {
    return 'credit';
  }
  return !account.plaidAccountId && tradeNamePattern.test(account.name)
    ? 'trade'
    : 'bank';
}

/** Keeps bank and credit card accounts, ordered by kind then by code and name. */
export function selectCardAccounts(
  accounts: BankingAccountsListResponse,
): BankingAccount[] {
  return accounts
    .filter(
      ({ accountType }) =>
        accountType === ACCOUNT_TYPE.BANK ||
        accountType === ACCOUNT_TYPE.CREDIT_CARD,
    )
    .sort(
      (a, b) =>
        kindOrder.indexOf(getAccountCardKind(a)) -
          kindOrder.indexOf(getAccountCardKind(b)) ||
        (a.code ?? '').localeCompare(b.code ?? '') ||
        a.name.localeCompare(b.name),
    );
}

/** Bank minus book balance, or null when the bank reports no balance. */
export function getBalanceDifference({
  bankBalance,
  amount,
}: Pick<BankingAccount, 'bankBalance' | 'amount'>): number | null {
  if (bankBalance == null) {
    return null;
  }
  // Rounds away float noise so equal balances compare equal.
  return Math.round((Number(bankBalance) - Number(amount ?? 0)) * 100) / 100;
}

/**
 * Feed accounts are compared with the bank, and what is left to do is their
 * uncategorized feed. Accounts without a bank balance can only be checked
 * against a statement, so their unreconciled ledger lines are counted.
 */
export function getAccountCardStatus(
  account: Pick<
    BankingAccount,
    | 'bankBalance'
    | 'amount'
    | 'uncategorizedTransactionsCount'
    | 'unreconciledTransactionsCount'
  >,
): AccountCardStatus {
  const difference = getBalanceDifference(account);

  if (difference === 0) {
    return { type: 'balanced' };
  }
  const count =
    difference === null
      ? account.unreconciledTransactionsCount
      : account.uncategorizedTransactionsCount;

  if (count > 0) {
    return { type: 'pending', count };
  }
  return { type: difference === null ? 'clear' : 'different' };
}

const issuerThemes: Array<[RegExp, string]> = [
  [/venture x/i, 'ventureX'],
  [/voice/i, 'huntingtonVoice'],
  [/huntington/i, 'huntington'],
  [/chase/i, 'chase'],
  [/capital one/i, 'capitalOne'],
  [/u\.?s\.? bank/i, 'usBank'],
  [/trade first/i, 'tradeFirst'],
  [/metro trad/i, 'metroTrading'],
  [/american express|amex/i, 'amex'],
  [/bank of america/i, 'bankOfAmerica'],
  [/wells fargo/i, 'wellsFargo'],
  [/citi/i, 'citi'],
];

const fallbackThemes = ['slate', 'plum', 'teal', 'umber'];

/** Resolves the card face, preferring the product name over the institution. */
export function getAccountCardTheme(
  account: Pick<BankingAccount, 'id' | 'name' | 'plaidInstitutionName'>,
): string {
  const match =
    issuerThemes.find(([pattern]) => pattern.test(account.name)) ??
    issuerThemes.find(([pattern]) =>
      pattern.test(account.plaidInstitutionName ?? ''),
    );
  return match?.[1] ?? fallbackThemes[account.id % fallbackThemes.length];
}
