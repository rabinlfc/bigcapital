import { DeleteMatchCreatedTransactionsOnUnmatch } from './DeleteMatchCreatedTransactionsOnUnmatch';

describe('DeleteMatchCreatedTransactionsOnUnmatch', () => {
  const trx = { id: 'trx' } as any;

  /** Builds the subscriber with the match links left after the unmatch. */
  const build = (
    remainingLinks: Array<{ referenceType: string; referenceId: number }>,
  ) => {
    const deleteBillPayment = {
      deleteBillPayment: jest.fn().mockResolvedValue(undefined),
    };
    const deletePaymentReceived = {
      deletePaymentReceive: jest.fn().mockResolvedValue(undefined),
    };
    const deleteRefund = {
      deleteRefundVendorCreditRefund: jest.fn().mockResolvedValue(undefined),
    };
    const deleteCreditNoteRefund = {
      deleteCreditNoteRefund: jest.fn().mockResolvedValue(undefined),
    };
    const query = jest.fn(() => ({
      findOne: jest.fn(async ({ referenceType, referenceId }) =>
        remainingLinks.find(
          (l) =>
            l.referenceType === referenceType && l.referenceId === referenceId,
        ),
      ),
    }));
    const subscriber = new DeleteMatchCreatedTransactionsOnUnmatch(
      deleteBillPayment as any,
      deletePaymentReceived as any,
      deleteRefund as any,
      deleteCreditNoteRefund as any,
      (() => ({ query })) as any,
    );
    return {
      subscriber,
      deleteBillPayment,
      deletePaymentReceived,
      deleteRefund,
      deleteCreditNoteRefund,
      query,
    };
  };

  it('deletes the bill payment and refund created by the removed matches', async () => {
    const { subscriber, deleteBillPayment, deleteRefund, query } = build([]);

    await subscriber.handleUnmatched({
      uncategorizedTransactionId: 1,
      matches: [
        { referenceType: 'Bill', referenceId: 10 },
        { referenceType: 'BillPayment', referenceId: 20 },
        { referenceType: 'VendorCredit', referenceId: 30 },
        { referenceType: 'RefundVendorCredit', referenceId: 40 },
      ],
      trx,
    });

    expect(deleteBillPayment.deleteBillPayment).toHaveBeenCalledWith(20, trx);
    expect(deleteRefund.deleteRefundVendorCreditRefund).toHaveBeenCalledWith(
      40,
      trx,
    );
    expect(query).toHaveBeenCalledWith(trx);
  });

  it('deletes the refund created by a credit note match', async () => {
    const { subscriber, deleteCreditNoteRefund } = build([]);

    await subscriber.handleUnmatched({
      uncategorizedTransactionId: 1,
      matches: [
        { referenceType: 'CreditNote', referenceId: 70 },
        { referenceType: 'RefundCreditNote', referenceId: 80 },
      ],
      trx,
    });

    expect(deleteCreditNoteRefund.deleteCreditNoteRefund).toHaveBeenCalledTimes(
      1,
    );
    expect(deleteCreditNoteRefund.deleteCreditNoteRefund).toHaveBeenCalledWith(
      80,
      trx,
    );
  });

  it('deletes the payment received created by an invoice match', async () => {
    const { subscriber, deletePaymentReceived } = build([]);

    await subscriber.handleUnmatched({
      uncategorizedTransactionId: 1,
      matches: [
        { referenceType: 'SaleInvoice', referenceId: 50 },
        { referenceType: 'PaymentReceive', referenceId: 60 },
      ],
      trx,
    });

    expect(deletePaymentReceived.deletePaymentReceive).toHaveBeenCalledTimes(1);
    expect(deletePaymentReceived.deletePaymentReceive).toHaveBeenCalledWith(
      60,
      trx,
    );
  });

  it('keeps a payment still matched to another bank line', async () => {
    const { subscriber, deleteBillPayment } = build([
      { referenceType: 'BillPayment', referenceId: 20 },
    ]);

    await subscriber.handleUnmatched({
      uncategorizedTransactionId: 1,
      matches: [{ referenceType: 'BillPayment', referenceId: 20 }],
      trx,
    });

    expect(deleteBillPayment.deleteBillPayment).not.toHaveBeenCalled();
  });

  it('leaves documents the user matched directly untouched', async () => {
    const {
      subscriber,
      deleteBillPayment,
      deletePaymentReceived,
      deleteRefund,
    } = build([]);

    await subscriber.handleUnmatched({
      uncategorizedTransactionId: 1,
      matches: [
        { referenceType: 'Expense', referenceId: 5 },
        { referenceType: 'ManualJournal', referenceId: 6 },
      ],
      trx,
    });

    expect(deleteBillPayment.deleteBillPayment).not.toHaveBeenCalled();
    expect(deletePaymentReceived.deletePaymentReceive).not.toHaveBeenCalled();
    expect(deleteRefund.deleteRefundVendorCreditRefund).not.toHaveBeenCalled();
  });

  it('does nothing when the event carries no matches', async () => {
    const { subscriber, query } = build([]);
    await subscriber.handleUnmatched({ uncategorizedTransactionId: 1, trx });
    expect(query).not.toHaveBeenCalled();
  });
});
