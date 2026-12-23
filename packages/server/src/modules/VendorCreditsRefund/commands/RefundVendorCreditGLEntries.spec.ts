import { Ledger } from '@/modules/Ledger/Ledger';
import { RefundVendorCreditGLEntries } from './RefundVendorCreditGLEntries';

const balanceChange = (accountNormal: string) => {
  const service = new RefundVendorCreditGLEntries(null, null, null, null);
  const refund = {
    amount: 100,
    depositAccountId: 900,
    depositAccount: { accountNormal },
    vendorCredit: { vendorId: 50 },
  };
  return new Ledger(service.getRefundVendorCreditGLEntries(refund as any, 1))
    .whereAccountId(900)
    .getClosingBalance();
};

describe('RefundVendorCreditGLEntries', () => {
  it('raises the balance of a bank account', () => {
    expect(balanceChange('debit')).toBe(100);
  });

  it('lowers the amount owed on a credit card', () => {
    expect(balanceChange('credit')).toBe(-100);
  });
});
