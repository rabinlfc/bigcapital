import { findDuplicateTransactions } from './findDuplicateTransactions';

describe('findDuplicateTransactions', () => {
  const line = (id: number, overrides = {}) => ({
    id,
    date: '2026-05-12',
    amount: -120.5,
    description: 'Office Supplies',
    ...overrides,
  });

  it('flags later lines with the same date, amount and description', () => {
    const rows = [line(1), line(2), line(3)];
    const duplicates = findDuplicateTransactions(rows, rows);

    expect(duplicates.has(1)).toBe(false);
    expect(duplicates.get(2)).toBe(1);
    expect(duplicates.get(3)).toBe(1);
  });

  it('matches an earlier line outside the checked page', () => {
    const duplicates = findDuplicateTransactions(
      [line(9)],
      [line(4, { date: new Date('2026-05-12T00:00:00') }), line(9)],
    );
    expect(duplicates.get(9)).toBe(4);
  });

  it('ignores case, spacing and amount formatting', () => {
    const duplicates = findDuplicateTransactions(
      [line(2, { description: '  office   SUPPLIES ', amount: '-120.50' })],
      [line(1), line(2)],
    );
    expect(duplicates.get(2)).toBe(1);
  });

  it('does not flag lines that differ in date, amount or description', () => {
    const rows = [
      line(1),
      line(2, { date: '2026-05-13' }),
      line(3, { amount: 120.5 }),
      line(4, { description: 'Office rent' }),
    ];
    expect(findDuplicateTransactions(rows, rows).size).toBe(0);
  });
});
