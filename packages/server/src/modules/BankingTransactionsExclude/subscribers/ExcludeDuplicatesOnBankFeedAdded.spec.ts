import type { Knex } from 'knex';
import type { IImportFileCommitedEventPayload } from '@/modules/Import/interfaces';
import type { ExcludeDuplicateBankTransactionsService } from '../commands/ExcludeDuplicateBankTransactions.service';
import { ExcludeDuplicatesOnBankFeedAdded } from './ExcludeDuplicatesOnBankFeedAdded';

const createSubscriber = () => {
  const excludeBatchDuplicates = jest.fn();
  const subscriber = new ExcludeDuplicatesOnBankFeedAdded({
    excludeBatchDuplicates,
  } as unknown as ExcludeDuplicateBankTransactionsService);
  return { subscriber, excludeBatchDuplicates };
};

const importEvent = (
  meta: object = {},
  params: object = { batch: 'statement' },
) =>
  ({
    importId: 'statement.csv',
    params,
    meta: {
      resource: 'UncategorizedBankTransaction',
      createdCount: 2,
      ...meta,
    },
  }) as unknown as IImportFileCommitedEventPayload;

describe('ExcludeDuplicatesOnBankFeedAdded', () => {
  it('checks a synced batch inside the transaction that created it', async () => {
    const { subscriber, excludeBatchDuplicates } = createSubscriber();
    const trx = {} as Knex.Transaction;

    await subscriber.excludeDuplicatesOnPlaidSynced({
      plaidAccountId: 1,
      batch: 'sync',
      trx,
    });
    expect(excludeBatchDuplicates).toHaveBeenCalledWith('sync', trx);
  });

  it('checks the batch of a committed bank statement import', async () => {
    const { subscriber, excludeBatchDuplicates } = createSubscriber();

    await subscriber.excludeDuplicatesOnImportCommitted(importEvent());
    expect(excludeBatchDuplicates).toHaveBeenCalledWith('statement');
  });

  it.each([
    ['another resource', importEvent({ resource: 'Item' })],
    ['no created rows', importEvent({ createdCount: 0 })],
    ['a missing batch', importEvent({}, {})],
  ])('skips an import with %s', async (_reason, event) => {
    const { subscriber, excludeBatchDuplicates } = createSubscriber();

    await subscriber.excludeDuplicatesOnImportCommitted(event);
    expect(excludeBatchDuplicates).not.toHaveBeenCalled();
  });
});
