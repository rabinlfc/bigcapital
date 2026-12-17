import { Ledger } from '@/modules/Ledger/Ledger';
import { ACCOUNT_TYPE } from '@/constants/accounts';
import { BillPaymentAccrualGL } from './BillPaymentAccrualGL';
import { BillPaymentCashGL } from './BillPaymentCashGL';
import { BillPaymentValidators } from './BillPaymentValidators.service';
import { Account } from '../../Accounts/models/Account.model';

const PAYMENT_ACCOUNT_ID = 900;

const buildBillPayment = (accountNormal: string): any => ({
  id: 1,
  vendorId: 5,
  currencyCode: 'USD',
  exchangeRate: 1,
  localAmount: 500,
  paymentDate: '2026-11-20',
  createdAt: new Date('2026-11-20'),
  paymentAccountId: PAYMENT_ACCOUNT_ID,
  paymentAccount: { accountNormal },
  entries: [
    {
      paymentAmount: 500,
      bill: {
        exchangeRate: 1,
        totalLocal: 500,
        entries: [
          {
            itemId: 10,
            totalExcludingTax: 500,
            taxAmount: 0,
            costAccountId: 200,
            item: { type: 'service' },
          },
        ],
      },
    },
  ],
});

const closingBalance = (ledger: any): number =>
  new Ledger(ledger.getEntries())
    .whereAccountId(PAYMENT_ACCOUNT_ID)
    .getClosingBalance();

describe('Bill payment account normal', () => {
  it.each([
    ['debit', -500],
    ['credit', 500],
  ])('changes a %s-normal account balance by %d', (normal, expected) => {
    const billPayment = buildBillPayment(normal);

    const accrual = new BillPaymentAccrualGL(billPayment)
      .setAPAccountId(1)
      .setGainLossAccountId(2)
      .setBaseCurrency('USD')
      .getBillPaymentLedger();
    const cash = new BillPaymentCashGL(billPayment)
      .setTaxPayableAccountId(3)
      .setPurchaseDiscountAccountId(4)
      .setOtherExpensesAccountId(6)
      .getLedger();

    expect(closingBalance(accrual)).toBe(expected);
    expect(closingBalance(cash)).toBe(expected);
  });
});

describe('BillPaymentValidators.getPaymentAccountOrThrowError', () => {
  const validate = (accountType: string) => {
    const account = Object.assign(new Account(), { accountType });
    const accountModel: any = () => ({
      query: () => ({ findById: async () => account }),
    });
    return new BillPaymentValidators(
      null,
      null,
      null,
      null,
      accountModel,
    ).getPaymentAccountOrThrowError(PAYMENT_ACCOUNT_ID);
  };

  it('accepts credit card accounts', async () => {
    await expect(validate(ACCOUNT_TYPE.CREDIT_CARD)).resolves.toBeDefined();
  });

  it('rejects unsupported account types', async () => {
    await expect(validate(ACCOUNT_TYPE.EXPENSE)).rejects.toMatchObject({
      errorType: 'PAYMENT_ACCOUNT_NOT_CURRENT_ASSET_TYPE',
    });
  });
});
