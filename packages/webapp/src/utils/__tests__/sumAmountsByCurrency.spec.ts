import { sumAmountsByCurrency } from '../sumAmountsByCurrency';

describe('sumAmountsByCurrency', () => {
  it('adds string and negative amounts and ignores missing ones', () => {
    expect(
      sumAmountsByCurrency([
        { amount: '100.50', currencyCode: 'USD' },
        { amount: 50, currencyCode: 'USD' },
        { amount: -25, currencyCode: 'USD' },
        { amount: null, currencyCode: 'USD' },
      ]),
    ).toEqual([{ currencyCode: 'USD', amount: 125.5 }]);
  });

  it('keeps currencies separate', () => {
    expect(
      sumAmountsByCurrency([
        { amount: 10, currencyCode: 'USD' },
        { amount: 7, currencyCode: 'EUR' },
        { amount: 5, currencyCode: 'USD' },
      ]),
    ).toEqual([
      { currencyCode: 'USD', amount: 15 },
      { currencyCode: 'EUR', amount: 7 },
    ]);
  });
});
