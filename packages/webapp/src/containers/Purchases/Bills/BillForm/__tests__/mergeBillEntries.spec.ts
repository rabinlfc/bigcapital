import { mergeBillEntries, unmergeBillEntries } from '../mergeBillEntries';
import { defaultBillEntry, type BillFormEntry } from '../utils';
import { TaxType } from '@/interfaces/TaxRates';

const line = (description: string, rate: number, extra = {}) => ({
  ...defaultBillEntry,
  description,
  quantity: 1,
  rate,
  costAccountId: 10,
  ...extra,
});

const form = (
  entries: BillFormEntry[],
  inclusiveExclusiveTax = TaxType.Inclusive,
) => ({ entries, discount: '5', adjustment: '1', inclusiveExclusiveTax });

describe('mergeBillEntries', () => {
  const entries = [
    line('Shipping', 5, { costAccountId: 20 }),
    line('Towels', 100),
    line('Tissues', 29.97, { quantity: 2, discount: 50 }),
    defaultBillEntry,
  ];

  it('merges all the lines into one of the document total', () => {
    const merged = mergeBillEntries(form(entries), 'Supplies', 129.97);

    expect(merged.entries).toHaveLength(2);
    expect(merged.entries[0]).toMatchObject({
      description: 'Supplies',
      quantity: 1,
      amount: 129.97,
      costAccountId: 10,
    });
    expect(merged.entries[1].description).toBe('');
    expect(merged).toMatchObject({ discount: '', adjustment: '' });
  });

  it('keeps the total of the lines without a document', () => {
    const merged = mergeBillEntries(form(entries), 'Supplies', null);

    expect(merged.entries[0].amount).toBe(134.97);
    expect(merged).toMatchObject({ discount: '5', adjustment: '1' });
  });

  it('adds up to the document total with an exclusive tax', () => {
    const tax = { taxRateId: 1, taxRate: 10 };
    const [merged] = mergeBillEntries(
      form([line('A', 60, tax), line('B', 40, tax)], TaxType.Exclusive),
      'AB',
      110,
    ).entries;

    expect(merged).toMatchObject({ rate: 100, taxRateId: 1 });
    expect(merged.taxAmount).toBeCloseTo(10);
  });

  it('includes the taxes of different rates in the amount', () => {
    const lines = [
      line('A', 100, { taxRateId: 1, taxRate: 10 }),
      line('B', 50),
    ];
    const [merged] = mergeBillEntries(
      form(lines, TaxType.Exclusive),
      'AB',
      null,
    ).entries;

    expect(merged).toMatchObject({ rate: 160, taxRateId: '', taxAmount: 0 });
  });

  it('unmerges to the original lines and keeps the ones added since', () => {
    const original = form(entries);
    const merged = mergeBillEntries(original, 'Supplies', 129.97);
    const { inclusiveExclusiveTax, ...unmerged } = original;

    const result = unmergeBillEntries(unmerged, [
      merged.entries[0],
      line('Added', 3),
      defaultBillEntry,
    ]);
    expect(result.entries.map(({ description }) => description)).toEqual([
      'Shipping',
      'Towels',
      'Tissues',
      'Added',
      '',
    ]);
    expect(result).toMatchObject({ discount: '5', adjustment: '1' });
  });
});
