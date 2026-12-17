import { GetPerfectMatchedTransactions } from './GetPerfectMatchedTransactions.service';
import { GetMatchedTransactionInvoicesTransformer } from './GetMatchedTransactionInvoicesTransformer';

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
        : {
            amount: doc.dueAmount,
            date: doc.billDate,
            transactionId: doc.id,
            transactionType: 'Bill',
          },
    ),
  ),
};

const buildService = ({ transactions, invoices = [], bills = [] }) =>
  new GetPerfectMatchedTransactions(
    transformer as any,
    modelMock(invoices),
    modelMock(bills),
    modelMock(transactions),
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

  it('returns an empty list without querying when no ids are given', async () => {
    const service = buildService({ transactions: [] });
    expect(await service.getPerfectMatches([])).toEqual([]);
  });
});
