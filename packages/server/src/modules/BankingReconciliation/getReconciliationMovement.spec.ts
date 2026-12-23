import { getReconciliationMovement } from './getReconciliationMovement';

describe('getReconciliationMovement', () => {
  const entries = [
    { debit: 0, credit: 120.5 },
    { debit: 20, credit: 0 },
  ];

  it('adds deposits and subtracts withdrawals on a bank account', () => {
    expect(getReconciliationMovement({ accountNormal: 'debit' }, entries)).toBe(
      -100.5,
    );
  });

  it('adds charges and subtracts payments on a credit card', () => {
    expect(
      getReconciliationMovement({ accountNormal: 'credit' }, entries),
    ).toBe(100.5);
  });

  it('returns a plain zero when nothing is cleared', () => {
    expect(getReconciliationMovement({ accountNormal: 'credit' }, [])).toBe(0);
  });
});
