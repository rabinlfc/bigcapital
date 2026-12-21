import { FeedLine, findSurplusDuplicates } from './findSurplusDuplicates';

const line = (
  id: number,
  batch: string | null,
  overrides: Partial<FeedLine> = {},
): FeedLine => ({
  id,
  batch,
  date: '2026-05-12',
  amount: -120.5,
  description: 'Office Supplies',
  isExcluded: false,
  isUsed: false,
  ...overrides,
});

describe('findSurplusDuplicates', () => {
  it('keeps the first copy of a line delivered by several batches', () => {
    expect(
      findSurplusDuplicates([line(1, 'a'), line(2, 'b'), line(3, 'c')]),
    ).toEqual([3, 2]);
  });

  it('keeps equal lines the bank reported in the same batch', () => {
    expect(findSurplusDuplicates([line(1, 'a'), line(2, 'a')])).toEqual([]);
  });

  it('excludes the whole repeated set when a batch holds equal lines', () => {
    expect(
      findSurplusDuplicates([
        line(1, 'a'),
        line(2, 'a'),
        line(3, 'b'),
        line(4, 'b'),
      ]),
    ).toEqual([4, 3]);
  });

  it('keeps the only active copy when the earlier one is excluded', () => {
    expect(
      findSurplusDuplicates([line(1, 'a', { isExcluded: true }), line(2, 'b')]),
    ).toEqual([]);
  });

  it('keeps the categorized or matched copy over an earlier one', () => {
    expect(
      findSurplusDuplicates([line(1, 'a'), line(2, 'b', { isUsed: true })]),
    ).toEqual([1]);
    expect(
      findSurplusDuplicates([
        line(1, 'a', { isUsed: true }),
        line(2, 'b', { isUsed: true }),
      ]),
    ).toEqual([]);
  });

  it.each([
    { date: '2026-05-13' },
    { amount: -120.51 },
    { description: 'Office rent' },
    { payee: 'Staples' },
    { referenceNo: '1001' },
    { currencyCode: 'CAD' },
  ])('keeps lines that differ in %p', (overrides) => {
    expect(
      findSurplusDuplicates([line(1, 'a'), line(2, 'b', overrides)]),
    ).toEqual([]);
  });
});
