import { Ledger } from '@/modules/Ledger/Ledger';
import { RefundCreditNoteGLEntries } from './RefundCreditNoteGLEntries';

const balanceChange = (accountNormal: string) => {
  const service = new RefundCreditNoteGLEntries(null, null, null);
  const refund = {
    amount: 100,
    fromAccountId: 900,
    fromAccount: { accountNormal },
    creditNote: { customerId: 50 },
  };
  return new Ledger(service.getRefundCreditGLEntries(refund as any, 1))
    .whereAccountId(900)
    .getClosingBalance();
};

describe('RefundCreditNoteGLEntries', () => {
  it('lowers the balance of a bank account', () => {
    expect(balanceChange('debit')).toBe(-100);
  });

  it('raises the amount owed on a credit card', () => {
    expect(balanceChange('credit')).toBe(100);
  });
});
