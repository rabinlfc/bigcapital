import { GetPerfectMatchedTransactions } from './GetPerfectMatchedTransactions.service';
import { GetMatchedTransactionInvoicesTransformer } from './GetMatchedTransactionInvoicesTransformer';
import { GetMatchedTransactionVendorCreditsTransformer } from './GetMatchedTransactionVendorCreditsTransformer';
import { GetMatchedTransactionCreditNotesTransformer } from './GetMatchedTransactionCreditNotesTransformer';

/**
 * Chainable query builder mock that resolves to the given rows.
 */
const queryMock = (rows: any[]) => {
  const builder: any = {};
  ['whereIn', 'where', 'modify', 'withGraphJoined', 'whereNull'].forEach(
    (method) => {
      builder[method] = jest.fn(() => builder);
    },
  );
  builder.onBuild = jest.fn((cb) => {
    cb(builder);
    return builder;
  });
  builder.then = (resolve, reject) =>
    Promise.resolve(rows).then(resolve, reject);
  return builder;
};

const modelMock = (rows: any[]) =>
  jest.fn(() => ({ query: jest.fn(() => queryMock(rows)) })) as any;

// Maps the documents the way the matched transactions transformers do.
const transformer = {
  transform: jest.fn(async (docs: any[], t: any) =>
    docs.map((doc) =>
      t instanceof GetMatchedTransactionInvoicesTransformer
        ? {
            amount: doc.dueAmount,
            date: doc.invoiceDate,
            transactionId: doc.id,
            transactionType: 'SaleInvoice',
          }
        : t instanceof GetMatchedTransactionVendorCreditsTransformer
          ? {
              amount: doc.creditsRemaining,
              date: doc.vendorCreditDate,
              transactionId: doc.id,
              transactionType: 'VendorCredit',
            }
          : t instanceof GetMatchedTransactionCreditNotesTransformer
            ? {
                amount: doc.creditsRemaining,
                date: doc.creditNoteDate,
                transactionId: doc.id,
                transactionType: 'CreditNote',
              }
            : {
                amount: doc.dueAmount,
                date: doc.billDate,
                transactionId: doc.id,
                transactionType: 'Bill',
              },
    ),
  ),
};

const buildService = ({
  transactions,
  invoices = [],
  bills = [],
  vendorCredits = [],
  creditNotes = [],
  transfers = [],
}: {
  transactions: any[];
  invoices?: any[];
  bills?: any[];
  vendorCredits?: any[];
  creditNotes?: any[];
  transfers?: any[];
}) =>
  new GetPerfectMatchedTransactions(
    transformer as any,
    modelMock(invoices),
    modelMock(bills),
    modelMock(transactions),
    modelMock(vendorCredits),
    modelMock(creditNotes),
    { getTransfers: jest.fn().mockResolvedValue(transfers) } as any,
  );

describe('GetPerfectMatchedTransactions', () => {
  it('matches deposits to invoices and withdrawals to bills on same amount and day', async () => {
    const service = buildService({
      transactions: [
        { id: 1, amount: 100, date: '2026-01-10' },
        { id: 2, amount: -50, date: '2026-01-11' },
        { id: 3, amount: 70, date: '2026-01-12' },
      ],
      invoices: [
        { id: 11, dueAmount: 100, invoiceDate: '2026-01-10' },
        { id: 12, dueAmount: 70, invoiceDate: '2026-01-13' },
      ],
      bills: [{ id: 21, amount: 50, dueAmount: 50, billDate: '2026-01-11' }],
    });
    const result = await service.getPerfectMatches([1, 2, 3]);

    expect(result).toEqual([
      {
        uncategorizedTransactionId: 1,
        match: expect.objectContaining({
          transactionId: 11,
          transactionType: 'SaleInvoice',
        }),
      },
      {
        uncategorizedTransactionId: 2,
        match: expect.objectContaining({
          transactionId: 21,
          transactionType: 'Bill',
        }),
      },
    ]);
  });

  it('skips ambiguous transactions that have more than one candidate', async () => {
    const service = buildService({
      transactions: [{ id: 1, amount: 100, date: '2026-01-10' }],
      invoices: [
        { id: 11, dueAmount: 100, invoiceDate: '2026-01-10' },
        { id: 12, dueAmount: 100, invoiceDate: '2026-01-10' },
      ],
    });
    expect(await service.getPerfectMatches([1])).toEqual([]);
  });

  it('matches bills on their due amount (total incl. tax and discount)', async () => {
    const service = buildService({
      transactions: [{ id: 2, amount: -55, date: '2026-01-11' }],
      // Subtotal 50 + exclusive tax 5 = due 55.
      bills: [{ id: 21, amount: 50, dueAmount: 55, billDate: '2026-01-11' }],
    });
    expect(await service.getPerfectMatches([2])).toEqual([
      {
        uncategorizedTransactionId: 2,
        match: expect.objectContaining({ transactionId: 21 }),
      },
    ]);
  });

  it('skips fully settled bills with no due amount', async () => {
    const service = buildService({
      transactions: [{ id: 2, amount: -50, date: '2026-01-11' }],
      bills: [{ id: 21, amount: 50, dueAmount: 0, billDate: '2026-01-11' }],
    });
    expect(await service.getPerfectMatches([2])).toEqual([]);
  });

  it('matches deposits to vendor credits on their remaining credit', async () => {
    const service = buildService({
      transactions: [{ id: 4, amount: 30, date: '2026-01-14' }],
      vendorCredits: [
        { id: 31, creditsRemaining: 30, vendorCreditDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([4])).toEqual([
      {
        uncategorizedTransactionId: 4,
        match: expect.objectContaining({
          transactionId: 31,
          transactionType: 'VendorCredit',
        }),
      },
    ]);
  });

  it('skips a deposit when an invoice and a vendor credit both fit', async () => {
    const service = buildService({
      transactions: [{ id: 4, amount: 30, date: '2026-01-14' }],
      invoices: [{ id: 11, dueAmount: 30, invoiceDate: '2026-01-14' }],
      vendorCredits: [
        { id: 31, creditsRemaining: 30, vendorCreditDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([4])).toEqual([]);
  });

  it('never matches withdrawals to vendor credits', async () => {
    const service = buildService({
      transactions: [{ id: 5, amount: -30, date: '2026-01-14' }],
      vendorCredits: [
        { id: 31, creditsRemaining: 30, vendorCreditDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([5])).toEqual([]);
  });

  it('matches withdrawals to credit notes on their remaining credit', async () => {
    const service = buildService({
      transactions: [{ id: 6, amount: -45, date: '2026-01-14' }],
      creditNotes: [
        { id: 41, creditsRemaining: 45, creditNoteDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([6])).toEqual([
      {
        uncategorizedTransactionId: 6,
        match: expect.objectContaining({
          transactionId: 41,
          transactionType: 'CreditNote',
        }),
      },
    ]);
  });

  it('skips a withdrawal when a bill and a credit note both fit', async () => {
    const service = buildService({
      transactions: [{ id: 6, amount: -45, date: '2026-01-14' }],
      bills: [{ id: 21, dueAmount: 45, billDate: '2026-01-14' }],
      creditNotes: [
        { id: 41, creditsRemaining: 45, creditNoteDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([6])).toEqual([]);
  });

  it('never matches deposits to credit notes', async () => {
    const service = buildService({
      transactions: [{ id: 7, amount: 45, date: '2026-01-14' }],
      creditNotes: [
        { id: 41, creditsRemaining: 45, creditNoteDate: '2026-01-14' },
      ],
    });
    expect(await service.getPerfectMatches([7])).toEqual([]);
  });

  it('returns an empty list without querying when no ids are given', async () => {
    const service = buildService({ transactions: [] });
    expect(await service.getPerfectMatches([])).toEqual([]);
  });

  describe('transfers', () => {
    const transferOut = {
      transactionId: 51,
      amount: 500,
      date: '2026-01-14',
      transactionNormal: 'credit',
      referenceType: 'CashflowTransaction',
    };
    const transferIn = { ...transferOut, transactionNormal: 'debit' };
    const line = { accountId: 10, date: '2026-01-14' };

    it('matches a withdrawal to a transfer out and a deposit to a transfer in', async () => {
      const withdrawal = buildService({
        transactions: [{ ...line, id: 1, amount: -500 }],
        transfers: [transferOut],
      });
      const deposit = buildService({
        transactions: [{ ...line, id: 2, amount: 500 }],
        transfers: [transferIn],
      });
      expect(await withdrawal.getPerfectMatches([1])).toEqual([
        { uncategorizedTransactionId: 1, match: transferOut },
      ]);
      expect(await deposit.getPerfectMatches([2])).toEqual([
        { uncategorizedTransactionId: 2, match: transferIn },
      ]);
    });

    it('never matches a transfer in the opposite direction', async () => {
      const service = buildService({
        transactions: [{ ...line, id: 1, amount: 500 }],
        transfers: [transferOut],
      });
      expect(await service.getPerfectMatches([1])).toEqual([]);
    });

    it('matches a transfer the other bank posted up to 5 days apart', async () => {
      const build = (date: string) =>
        buildService({
          transactions: [{ ...line, date, id: 1, amount: 500 }],
          transfers: [transferIn],
        });
      expect(await build('2026-01-19').getPerfectMatches([1])).toHaveLength(1);
      expect(await build('2026-01-20').getPerfectMatches([1])).toEqual([]);
    });

    it('skips a nearby transfer that fits two bank lines', async () => {
      const service = buildService({
        transactions: [
          { ...line, date: '2026-01-15', id: 1, amount: 500 },
          { ...line, date: '2026-01-16', id: 2, amount: 500 },
        ],
        transfers: [transferIn],
      });
      expect(await service.getPerfectMatches([1, 2])).toEqual([]);
    });

    it('prefers the same day transfer over a nearby one', async () => {
      const nearby = { ...transferIn, transactionId: 52, date: '2026-01-16' };
      const service = buildService({
        transactions: [{ ...line, id: 1, amount: 500 }],
        transfers: [nearby, transferIn],
      });
      expect(await service.getPerfectMatches([1])).toEqual([
        { uncategorizedTransactionId: 1, match: transferIn },
      ]);
    });

    it('skips a deposit when an invoice and a transfer fit the same day', async () => {
      const service = buildService({
        transactions: [{ ...line, id: 1, amount: 500 }],
        invoices: [{ id: 11, dueAmount: 500, invoiceDate: '2026-01-14' }],
        transfers: [transferIn],
      });
      expect(await service.getPerfectMatches([1])).toEqual([]);
    });
  });
});
