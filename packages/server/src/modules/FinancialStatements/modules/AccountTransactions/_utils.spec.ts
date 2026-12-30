import { getEntryAmount, sumAmounts } from './_utils';

/** Builds an entry of an account that increases on the given side. */
const entry = (accountNormal: string, debit: number, credit: number) =>
  ({ account: { accountNormal }, debit, credit }) as Parameters<
    typeof getEntryAmount
  >[0];

describe('account transactions report amounts', () => {
  it.each([
    ['debit', 100, 0, 100],
    ['debit', 0, 25, -25],
    ['credit', 0, 100, 100],
    ['credit', 25, 0, -25],
    ['credit', 0, 0, 0],
  ])(
    'signs the amount by the side the %s account increases on',
    (normal, debit, credit, amount) => {
      expect(getEntryAmount(entry(normal, debit, credit))).toBe(amount);
    },
  );

  it('sums without the floating point error', () => {
    expect(sumAmounts([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
    expect(sumAmounts([])).toBe(0);
  });
});
