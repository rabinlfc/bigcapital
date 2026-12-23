export interface CurrencyAmount {
  /** The API sends some decimal columns as strings. */
  amount: number | string | null | undefined;
  currencyCode: string;
}

/**
 * Sums the amounts of each currency separately, in order of first appearance.
 */
export function sumAmountsByCurrency(amounts: readonly CurrencyAmount[]) {
  const totals = new Map<string, number>();

  for (const { amount, currencyCode } of amounts) {
    totals.set(
      currencyCode,
      (totals.get(currencyCode) ?? 0) + (Number(amount) || 0),
    );
  }
  return Array.from(totals, ([currencyCode, amount]) => ({
    currencyCode,
    amount,
  }));
}
