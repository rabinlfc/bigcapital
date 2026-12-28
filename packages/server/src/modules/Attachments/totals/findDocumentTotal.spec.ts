import { findDocumentTotal, parseAmounts } from './findDocumentTotal';
import type { TextRow } from './textRows';

/** Builds rows from lines, where "|" separates cells and each character is one unit wide. */
function rows(...lines: string[]): TextRow[] {
  return lines.map((line) => {
    let left = 0;
    return line
      .split('|')
      .map((part) => {
        const start = left + part.length - part.trimStart().length;
        left += part.length + 1;
        return {
          text: part.trim(),
          left: start,
          right: start + part.trim().length,
        };
      })
      .filter(({ text }) => text);
  });
}

describe('findDocumentTotal', () => {
  it.each([
    [
      'the total instead of its subtotal and tax',
      ['Subtotal | $485.00', 'Tax | $40.38', 'Total | $525.38'],
      525.38,
    ],
    [
      'the invoice total instead of the balance left after a deposit',
      ['Invoice Total | 525.38', 'Deposit | -100.00', 'Balance Due | 425.38'],
      525.38,
    ],
    [
      'the invoice total of an invoice that is already paid',
      ['Total | $525.38', 'Payments | ($525.38)', 'Amount Due | $0.00'],
      525.38,
    ],
    [
      'the amount due when it is the only total',
      ['Item A | 10.00', 'Amount Due | USD 525.38'],
      525.38,
    ],
    [
      'the new charges instead of a balance with older invoices',
      [
        'Previous Balance | 300.00',
        'Current Charges | 525.38',
        'Total Due | 825.38',
      ],
      525.38,
    ],
    [
      'an amount printed under its label',
      ['Invoice No   | Invoice Total', '3046224177   | 525.38'],
      525.38,
    ],
    [
      'the gross amount of a row that also holds net and tax',
      ['Total | 485.00 | 40.38 | 525.38'],
      525.38,
    ],
    ['an amount printed before its label', ['525.38 | Grand Total'], 525.38],
    [
      'the largest total when sections print their own',
      ['Total | 125.38', 'Total | 525.38', 'Total | 400.00'],
      525.38,
    ],
    ['a vendor credit as a negative amount', ['Total | (525.38)'], -525.38],
    ['European separators', ['Gesamtbetrag | 1.525,38 €'], 1525.38],
    ['whole amounts next to a currency', ['Grand Total | ₹ 1,939'], 1939],
  ])('reads %s', (_, lines, amount) => {
    expect(findDocumentTotal(rows(...lines))?.amount).toBe(amount);
  });

  it('returns the label, so a person can check the reading', () => {
    expect(findDocumentTotal(rows('Invoice Total: | $525.38'))).toEqual({
      amount: 525.38,
      label: 'Invoice Total',
    });
  });

  it.each([
    ['amounts have no label', ['Gloves | 525.38', '525.38']],
    ['only a subtotal is printed', ['Subtotal | 525.38']],
    [
      'the label is the title of a line items column',
      ['Description | Qty | Total', 'Gloves | 2 | 25.38'],
    ],
    ['the total is a count', ['Total Items | 12.00', 'Total | 12']],
    ['the document is empty', []],
  ])('finds nothing when %s', (_, lines) => {
    expect(findDocumentTotal(rows(...lines))).toBeNull();
  });
});

describe('parseAmounts', () => {
  it.each([
    ['$1,234.56', [1234.56]],
    ['1.234,56', [1234.56]],
    ["1'234.56", [1234.56]],
    ['-12.00', [-12]],
    ['USD 40', [40]],
    ['12.28.2026', []],
    ['12/28/2026', []],
    ['8.25%', []],
    ['3046224177', []],
  ])('reads %s', (text, values) => {
    expect(parseAmounts(text).map(({ value }) => value)).toEqual(values);
  });
});
