// An optional currency symbol, digits with "," / "." separators and an
// optional trailing "%" — mirrors the amount shape `isNegativeAmount` accepts.
const AMOUNT = String.raw`[^\d\s()<>-]*\s?\d[\d,.]*%?`;
const NEGATIVE_AMOUNT = new RegExp(String.raw`^(?:-${AMOUNT}|\(${AMOUNT}\))$`);
const POSITIVE_AMOUNT = new RegExp(String.raw`^\+?${AMOUNT}$`);

export type AmountSign = 'negative' | 'positive' | null;

/**
 * Detects the sign of a number or a server-formatted amount string.
 * Zero amounts, empty values and non-amount text return `null`.
 */
export function getAmountSign(value: unknown): AmountSign {
  if (typeof value === 'number') {
    if (value < 0) return 'negative';
    if (value > 0) return 'positive';
    return null;
  }
  if (typeof value !== 'string') return null;

  const trimmed = value.trim();
  if (!/[1-9]/.test(trimmed)) return null;
  if (NEGATIVE_AMOUNT.test(trimmed)) return 'negative';
  if (POSITIVE_AMOUNT.test(trimmed)) return 'positive';
  return null;
}

/**
 * Class name for the amount sign: `is-negative-amount`, `is-positive-amount`
 * or `undefined`.
 */
export function amountSignClassName(value: unknown): string | undefined {
  const sign = getAmountSign(value);
  return sign ? `is-${sign}-amount` : undefined;
}
