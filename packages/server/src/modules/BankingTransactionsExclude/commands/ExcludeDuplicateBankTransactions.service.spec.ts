import type { Knex } from 'knex';
import { ExcludeDuplicateBankTransactionsService } from './ExcludeDuplicateBankTransactions.service';

const row = (id: number, batch: string) => ({
  id,
  batch,
  accountId: 7,
  date: '2026-05-12',
  amount: -120.5,
  description: 'Office Supplies',
  categorized: false,
  isExcluded: false,
  matchedBankTransactions: [],
});

/** Creates the service over in-memory feed lines of one account. */
const createService = (rows: ReturnType<typeof row>[]) => {
  const trx = {} as Knex.Transaction;
  const excludeBankTransaction = jest.fn();
  const query = jest.fn(() => {
    let result = rows;
    const builder: any = {
      select: () => builder,
      modify: () => builder,
      onBuild: () => builder,
      withGraphFetched: () => builder,
      where: (column: string, value: unknown) => {
        result = result.filter((line) => line[column] === value);
        return builder;
      },
      then: (resolve: (value: unknown) => void) => resolve(result),
    };
    return builder;
  });
  const service = new ExcludeDuplicateBankTransactionsService(
    { excludeBankTransaction } as any,
    { withTransaction: (work: any, outer?: any) => work(outer ?? trx) } as any,
    (() => ({ query })) as any,
  );
  return { service, excludeBankTransaction, query, trx };
};

describe('ExcludeDuplicateBankTransactionsService', () => {
  it('excludes every repeated copy of the account and reports the count', async () => {
    const { service, excludeBankTransaction, trx } = createService([
      row(1, 'a'),
      row(2, 'b'),
      row(3, 'c'),
    ]);

    await expect(service.excludeAccountDuplicates(7)).resolves.toEqual({
      excludedCount: 2,
    });
    expect(excludeBankTransaction.mock.calls).toEqual([
      [3, trx],
      [2, trx],
    ]);
  });

  it('excludes only lines of the new batch, using the given transaction', async () => {
    const { service, excludeBankTransaction, query } = createService([
      row(1, 'a'),
      row(2, 'b'),
      row(3, 'c'),
    ]);
    const syncTrx = {} as Knex.Transaction;

    await service.excludeBatchDuplicates('c', syncTrx);

    expect(excludeBankTransaction).toHaveBeenCalledTimes(1);
    expect(excludeBankTransaction.mock.calls[0][0]).toBe(3);
    expect(excludeBankTransaction.mock.calls[0][1]).toBe(syncTrx);
    query.mock.calls.forEach(([usedTrx]: any[]) =>
      expect(usedTrx).toBe(syncTrx),
    );
  });
});
