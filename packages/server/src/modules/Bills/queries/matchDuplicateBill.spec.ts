import { matchDuplicateBill } from './matchDuplicateBill';

const bill = {
  billNumber: 'INV-3046224177',
  referenceNo: 'PO-88',
  billDate: '2026-12-01',
  amount: 525.38,
};
const unrelated = {
  billNumber: 'INV-9',
  referenceNo: 'PO-9',
  billDate: '2026-01-09',
  amount: 9,
};

describe('matchDuplicateBill', () => {
  it('lists every field that agrees', () => {
    expect(matchDuplicateBill(bill, { ...bill })).toEqual([
      'billNumber',
      'referenceNo',
      'billDate',
      'amount',
    ]);
  });

  it.each(['inv 3046224177', 'INV3046224177', 'Inv.3046-224-177'])(
    'recognizes the bill number typed as %s',
    (billNumber) => {
      expect(matchDuplicateBill(bill, { ...unrelated, billNumber })).toEqual([
        'billNumber',
      ]);
    },
  );

  it('ignores the leading zeros of a bill number', () => {
    expect(
      matchDuplicateBill(
        { ...bill, billNumber: '001001' },
        { ...unrelated, billNumber: '1001' },
      ),
    ).toEqual(['billNumber']);
  });

  it.each([
    ['date and amount', ['billDate', 'amount']],
    ['reference and amount', ['referenceNo', 'amount']],
    ['reference and date', ['referenceNo', 'billDate']],
  ])('matches the same %s under another bill number', (_, fields) => {
    const other = { ...unrelated };
    fields.forEach((field) => (other[field] = bill[field]));
    expect(matchDuplicateBill(bill, other)).toEqual(fields);
  });

  it.each(['referenceNo', 'billDate', 'amount'])(
    'does not match the same %s alone',
    (field) => {
      expect(
        matchDuplicateBill(bill, { ...unrelated, [field]: bill[field] }),
      ).toEqual([]);
    },
  );

  it('does not count fields that both bills leave empty', () => {
    const empty = { billNumber: '', referenceNo: null, amount: 0 };
    expect(
      matchDuplicateBill(
        { ...empty, billDate: '2026-12-01' },
        { ...empty, billNumber: null, billDate: '2026-12-01' },
      ),
    ).toEqual([]);
  });

  it('compares amounts to the cent', () => {
    const sameDay = { billDate: '2026-12-01' };
    expect(
      matchDuplicateBill(
        { ...sameDay, amount: 0.1 + 0.2 },
        { ...sameDay, amount: 0.3 },
      ),
    ).toEqual(['billDate', 'amount']);
    expect(
      matchDuplicateBill(
        { ...sameDay, amount: 525.38 },
        { ...sameDay, amount: 525.39 },
      ),
    ).toEqual([]);
  });
});
