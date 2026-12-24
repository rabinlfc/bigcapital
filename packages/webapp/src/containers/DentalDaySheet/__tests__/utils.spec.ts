import {
  cleanDayAmounts,
  findDuplicateInvoice,
  getCalendarWeeks,
  getDepositReference,
  getNextInvoiceNo,
  sumDayAmounts,
  toDepositInvoices,
} from '../utils';

describe('dental day sheet utils', () => {
  it('drops the blank amounts and sums the rest without rounding drift', () => {
    const amounts = { cash_check: ['0.1', '', '0.2'], carecredit: ['0', ''] };

    expect(cleanDayAmounts(amounts)).toEqual({ cash_check: ['0.1', '0.2'] });
    expect(sumDayAmounts(amounts)).toBe(0.3);
    expect(sumDayAmounts(undefined)).toBe(0);
  });

  it.each([
    ['DD-', 'DD-00167', 'DD-00168'],
    ['DD-', 'DD-99999', 'DD-100000'],
    ['DD-', undefined, 'DD-00001'],
  ])('numbers the invoice after the last one', (prefix, last, next) => {
    expect(getNextInvoiceNo(prefix, last)).toBe(next);
  });

  it('numbers the references of many deposits in the same day', () => {
    expect(getDepositReference('2026-12-21', 0, 1)).toBe('261221');
    expect(getDepositReference('2026-12-17', 1, 3)).toBe('261217-2');
  });

  it('pads the month to whole weeks', () => {
    const weeks = getCalendarWeeks('2026-12-01');

    expect(weeks[0][0]).toBe('2026-11-29');
    expect(weeks[weeks.length - 1][6]).toBe('2027-01-02');
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it('picks the invoices of the deposit customers and finds duplicates', () => {
    const invoices = toDepositInvoices([
      {
        id: 1,
        invoiceNo: 'DD-00167',
        invoiceDate: '2026-12-21',
        total: 2018.9,
        customer: { displayName: 'Delta Dental' },
      },
      { id: 2, invoiceNo: 'TT-1', customer: { displayName: 'Trade First' } },
    ]);

    expect(invoices).toHaveLength(1);
    expect(findDuplicateInvoice(invoices, 'delta_dental', '2018.90')?.id).toBe(
      1,
    );
    expect(
      findDuplicateInvoice(invoices, 'cash_check', '2018.90'),
    ).toBeUndefined();
  });
});
