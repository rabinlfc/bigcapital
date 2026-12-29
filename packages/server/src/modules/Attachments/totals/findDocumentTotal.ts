import type { TextCell, TextRow } from './textRows';

export interface DocumentTotal {
  amount: number;
  /** The words printed next to the amount, so a person can check the reading. */
  label: string;
}

const CURRENCY =
  '(?:[$€£¥₹]|\\b(?:USD|EUR|GBP|CAD|AUD|NZD|INR|JPY|SEK|MXN|SAR|AED|Rs\\.?))';

/**
 * Amounts with two decimals, or whole amounts next to a currency. Dates, percentages
 * and plain counts are skipped, because they would be mistaken for money.
 */
const AMOUNT = new RegExp(
  `(?<![\\d.,/])[-−(]?\\s?${CURRENCY}?\\s?[-−(]?(?:` +
    `(?:\\d{1,3}(?:[.,'\\u00a0 ]\\d{3})+|\\d+)[.,]\\d{2}(?![\\d%]|[.,/-]\\d|\\s?%)` +
    `|(?<=${CURRENCY}\\s?[-−(]?)(?:\\d{1,3}(?:[.,]\\d{3})+|\\d+)(?![\\d%]|[.,/-]\\d))` +
    `\\)?`,
  'gi',
);

/** Totals of something other than what the vendor charges. */
const NOT_A_TOTAL =
  /\b(?:sub[\s-]*total|total (?:tax|vat|gst|hst|discounts?|savings|saved|qty|quantity|items?|units?|pieces|hours|hrs|weight|pages?|paid|payments?|credits?|deposits?|h\.?t\.?|exc\w*|before|net)|(?:tax|vat|gst|discounts?|payments?|credits?|deposits?|qty|items?|hours|ytd|year to date) total|total amount (?:paid|before|exc\w*)|net total|last invoice)\b/i;

/**
 * Labels from the most to the least specific. The invoice total outranks the amount
 * due, which also moves with deposits and with unpaid balances of earlier invoices.
 */
const TOTAL_LABELS = [
  /\b(?:grand total|invoice (?:total|amount)|bill (?:total|amount)|total (?:for this )?(?:invoice|bill|order)|total (?:invoice|bill|order) (?:amount|value)|(?:total )?(?:current|new) charges|total (?:amount )?inc\w*|total t\.?t\.?c\.?|total facture|total factura|total general|importe total|gesamtbetrag|rechnungsbetrag)\b/i,
  /\b(?:total|totalt|summa)\b(?!.*\b(?:due|payable|owed|owing|to pay|à payer|a pagar)\b)/i,
  /\b(?:total|amount|balance|payment|invoice) (?:amount |balance )?(?:due|payable|owed|owing)\b|\b(?:pay this amount|please pay|att betala|somme à payer|total (?:to pay|à payer|a pagar))\b/i,
];

/** Column titles of the line items, whose amounts below are not document totals. */
const LINE_ITEMS_HEADER =
  /\b(?:qty|quantity|rate|price|unit|description|item|hours|service|product|cantidad|precio)\b/i;

interface Amount {
  value: number;
  start: number;
  end: number;
}

/**
 * Finds the total a vendor charges in the rows of a document, or null when no amount
 * is labelled as one. An unlabelled amount is never guessed to be the total.
 */
export function findDocumentTotal(rows: TextRow[]): DocumentTotal | null {
  let best: (DocumentTotal & { rank: number }) | null = null;

  for (const [index, row] of rows.entries()) {
    for (const candidate of rowTotals(row, rows.slice(index + 1, index + 3))) {
      const rank = labelRank(candidate.label);
      // Sections repeat a label for their own share, which is never the largest.
      const isBetter =
        !best ||
        rank < best.rank ||
        (rank === best.rank &&
          Math.abs(candidate.amount) > Math.abs(best.amount));

      if (isBetter) best = { ...candidate, rank };
    }
  }
  return best && { amount: best.amount, label: best.label };
}

/**
 * Ranks how surely a label names the total of the document, or -1 when it doesn't.
 */
function labelRank(label: string): number {
  if (NOT_A_TOTAL.test(label)) return -1;
  return TOTAL_LABELS.findIndex((pattern) => pattern.test(label));
}

/**
 * Pairs each total label of a row with its amount beside it, or below it.
 */
function rowTotals(row: TextRow, below: TextRow[]): DocumentTotal[] {
  const text = row.map((cell) => cell.text).join('\t');
  const amounts = parseAmounts(text);

  if (!amounts.length) {
    return LINE_ITEMS_HEADER.test(text)
      ? []
      : row.flatMap((cell) => totalBelow(cell, below));
  }
  const totals: DocumentTotal[] = [];
  let label = '';
  let position = 0;
  let group: Amount[] = [];

  const closeGroup = /** Keep the amounts read so far if a total owns them. */ (
    nextLabel: string,
  ) => {
    // Some layouts print the label after its amounts.
    const owner = label || nextLabel;
    if (group.length && labelRank(owner) >= 0) {
      totals.push({ amount: largest(group), label: owner });
    }
    group = [];
  };
  for (const amount of amounts) {
    const words = cleanLabel(text.slice(position, amount.start));
    if (words) {
      closeGroup(words);
      label = words;
    }
    group.push(amount);
    position = amount.end;
  }
  closeGroup(cleanLabel(text.slice(position)));
  return totals;
}

/**
 * Reads the amount printed under a label, as in the summary boxes of an invoice.
 */
function totalBelow(label: TextCell, below: TextRow[]): DocumentTotal[] {
  if (labelRank(label.text) < 0) return [];

  for (const row of below) {
    for (const cell of row) {
      const isAligned = cell.left < label.right && cell.right > label.left;
      const amounts = isAligned ? parseAmounts(cell.text) : [];
      if (amounts.length) {
        return [{ amount: largest(amounts), label: cleanLabel(label.text) }];
      }
    }
  }
  return [];
}

/**
 * Strips the separators, counts and currencies around the words of a label.
 */
function cleanLabel(text: string): string {
  const words = text
    .replace(new RegExp(CURRENCY, 'gi'), ' ')
    .replace(/[\s:.()*]+/g, ' ')
    .trim();
  return /\p{L}{2}/u.test(words) ? words : '';
}

/**
 * Picks the amount furthest from zero, since a row can also hold its net and tax parts.
 */
function largest(amounts: Amount[]): number {
  return amounts.reduce(
    (result, { value }) =>
      Math.abs(value) > Math.abs(result) ? value : result,
    0,
  );
}

/**
 * Reads every amount of a text, accepting both 1,234.56 and 1.234,56.
 */
export function parseAmounts(text: string): Amount[] {
  return [...text.matchAll(AMOUNT)].map((match) => {
    const digits = match[0].replace(/[^\d.,]/g, '').replace(/^[.,]+/, '');
    const decimals = /[.,](\d{2})$/.exec(digits);
    const whole = decimals ? digits.slice(0, -3) : digits;
    const value = Number(
      `${whole.replace(/[.,]/g, '')}.${decimals ? decimals[1] : '0'}`,
    );
    const isNegative = /[-−(]/.test(match[0]);

    return {
      value: isNegative ? -value : value,
      start: match.index,
      end: match.index + match[0].length,
    };
  });
}
