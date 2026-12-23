import knex from 'knex';
import { knexSnakeCaseMappers } from 'objection';
import { AccountTransaction } from '@/modules/Accounts/models/AccountTransaction.model';
import { BankReconciliation } from '../models/BankReconciliation';
import { BankingReconciliationRepository } from './BankingReconciliationRepository';

describe('BankingReconciliationRepository.getUnreconciledTransactionsCounts', () => {
  const db = knex({
    client: 'mysql2',
    ...knexSnakeCaseMappers({ upperCase: true }),
  });
  const TransactionModel = AccountTransaction.bindKnex(db);
  const ReconciliationModel = BankReconciliation.bindKnex(db);

  const buildRepository = () =>
    new BankingReconciliationRepository(
      null as any,
      (() => TransactionModel) as any,
      null as any,
      null as any,
      (() => ReconciliationModel) as any,
      null as any,
      null as any,
    );

  afterEach(() => jest.restoreAllMocks());
  afterAll(() => db.destroy());

  it('skips the query when there are no accounts', async () => {
    const query = jest.spyOn(TransactionModel, 'query');

    await expect(
      buildRepository().getUnreconciledTransactionsCounts([]),
    ).resolves.toEqual(new Map());
    expect(query).not.toHaveBeenCalled();
  });

  it('counts uncleared lines from the first active reconciliation on', async () => {
    let sql = '';
    jest
      .spyOn(db.client, 'acquireConnection')
      .mockResolvedValue({ __knexUid: 'test' });
    jest.spyOn(db.client, 'releaseConnection').mockResolvedValue(undefined);
    jest
      .spyOn(db.client, '_query')
      .mockImplementation(async (_connection: any, query: any) => {
        sql = db.raw(query.sql, query.bindings).toString();
        query.response = [[{ ACCOUNT_ID: 7, TOTAL: '3' }], []];
        return query;
      });

    const counts = await buildRepository().getUnreconciledTransactionsCounts([
      7, 8,
    ]);

    expect(counts).toEqual(new Map([[7, 3]]));
    expect(sql).toContain('`CLEARED`.`ID` is null');
    expect(sql).toContain("not `STATUS` = 'voided'");
    expect(sql).toContain(
      '`ACCOUNTS_TRANSACTIONS`.`DATE` >= `FIRST_PERIOD`.`FIRST_START_DATE`',
    );
  });
});
