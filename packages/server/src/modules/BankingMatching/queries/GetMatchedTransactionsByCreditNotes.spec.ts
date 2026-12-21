import { GetMatchedTransactionsByCreditNotes } from './GetMatchedTransactionsByCreditNotes.service';

describe('GetMatchedTransactionsByCreditNotes.createMatchedTransaction', () => {
  const trx = { id: 'trx' } as any;

  const build = () => {
    const bankLine = {
      id: 1,
      accountId: 900,
      date: '2026-05-12',
      amount: -75,
      description: 'Customer refund',
    };
    const creditNote = { id: 30, creditsRemaining: 75, branchId: 3 };
    const findById = (row) =>
      jest.fn(() => ({ throwIfNotFound: jest.fn().mockResolvedValue(row) }));

    const createCreditNoteRefund = jest.fn().mockResolvedValue({ id: 40 });
    const insert = jest.fn().mockResolvedValue(undefined);

    const service = new GetMatchedTransactionsByCreditNotes(
      { createCreditNoteRefund } as any,
      {} as any,
      (() => ({
        query: jest.fn(() => ({ findById: findById(creditNote) })),
      })) as any,
      (() => ({
        query: jest.fn(() => ({ findById: findById(bankLine) })),
      })) as any,
    );
    service.matchedBankTransactionModel = (() => ({
      query: jest.fn(() => ({ insert })),
    })) as any;

    return { service, createCreditNoteRefund, insert };
  };

  it('refunds the remaining credit out of the bank account and links both', async () => {
    const { service, createCreditNoteRefund, insert } = build();

    await service.createMatchedTransaction(
      [1],
      { referenceType: 'CreditNote', referenceId: 30 },
      trx,
    );

    expect(createCreditNoteRefund).toHaveBeenCalledWith(
      30,
      expect.objectContaining({
        amount: 75,
        fromAccountId: 900,
        date: '2026-05-12',
        exchangeRate: 1,
        description: 'Customer refund',
        branchId: 3,
      }),
      trx,
    );
    expect(insert).toHaveBeenCalledWith({
      uncategorizedTransactionId: 1,
      referenceType: 'CreditNote',
      referenceId: 30,
    });
    expect(insert).toHaveBeenCalledWith({
      uncategorizedTransactionId: 1,
      referenceType: 'RefundCreditNote',
      referenceId: 40,
    });
  });
});
