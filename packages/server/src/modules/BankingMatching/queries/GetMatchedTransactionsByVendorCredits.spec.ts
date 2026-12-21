import { GetMatchedTransactionsByVendorCredits } from './GetMatchedTransactionsByVendorCredits.service';

describe('GetMatchedTransactionsByVendorCredits.createMatchedTransaction', () => {
  const trx = { id: 'trx' } as any;

  const build = () => {
    const bankLine = {
      id: 1,
      accountId: 900,
      date: '2026-05-12',
      amount: 75,
      description: 'Vendor refund',
    };
    const vendorCredit = { id: 30, creditsRemaining: 75, branchId: 3 };
    const findById = (row) =>
      jest.fn(() => ({ throwIfNotFound: jest.fn().mockResolvedValue(row) }));

    const createRefund = jest.fn().mockResolvedValue({ id: 40 });
    const insert = jest.fn().mockResolvedValue(undefined);

    const service = new GetMatchedTransactionsByVendorCredits(
      { createRefund } as any,
      {} as any,
      (() => ({
        query: jest.fn(() => ({ findById: findById(vendorCredit) })),
      })) as any,
      (() => ({
        query: jest.fn(() => ({ findById: findById(bankLine) })),
      })) as any,
    );
    service.matchedBankTransactionModel = (() => ({
      query: jest.fn(() => ({ insert })),
    })) as any;

    return { service, createRefund, insert };
  };

  it('refunds the remaining credit into the bank account and links both', async () => {
    const { service, createRefund, insert } = build();

    await service.createMatchedTransaction(
      [1],
      { referenceType: 'VendorCredit', referenceId: 30 },
      trx,
    );

    expect(createRefund).toHaveBeenCalledWith(
      30,
      expect.objectContaining({
        amount: 75,
        depositAccountId: 900,
        date: '2026-05-12',
        exchangeRate: 1,
        description: 'Vendor refund',
        branchId: 3,
      }),
      trx,
    );
    expect(insert).toHaveBeenCalledWith({
      uncategorizedTransactionId: 1,
      referenceType: 'VendorCredit',
      referenceId: 30,
    });
    expect(insert).toHaveBeenCalledWith({
      uncategorizedTransactionId: 1,
      referenceType: 'RefundVendorCredit',
      referenceId: 40,
    });
  });
});
