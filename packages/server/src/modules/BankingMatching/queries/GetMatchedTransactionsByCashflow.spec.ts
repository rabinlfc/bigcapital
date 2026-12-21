import knex from 'knex';
import { knexSnakeCaseMappers } from 'objection';
import { BankTransaction } from '@/modules/BankingTransactions/models/BankTransaction';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { GetMatchedTransactionCashflowTransformer } from './GetMatchedTransactionCashflowTransformer';
import { GetMatchedTransactionsByCashflow } from './GetMatchedTransactionsByCashflow';

describe('GetMatchedTransactionsByCashflow', () => {
  const CHECKING = 10;
  const SAVINGS = 20;

  describe('availableCashflows', () => {
    const db = knex({ client: 'mysql2', ...knexSnakeCaseMappers() });

    afterAll(() => db.destroy());

    it('only looks at the feed and reconciliations of the given account', () => {
      const service = new GetMatchedTransactionsByCashflow(
        {} as any,
        (() => BankTransaction.bindKnex(db)) as any,
        (() => UncategorizedBankTransaction.bindKnex(db)) as any,
      );
      const sql = (service as any)
        .availableCashflows(SAVINGS)
        .toKnexQuery()
        .toString();

      expect(sql).toContain(
        '(`cashflow_account_id` = 20 or `credit_account_id` = 20)',
      );
      // Each link only counts when it belongs to the account.
      expect(sql.match(/not exists/g)).toHaveLength(3);
      expect(sql.match(/`account_id` = 20/g)).toHaveLength(3);
    });
  });

  describe('transformer', () => {
    // Recorded from checking: 500 sent to savings.
    const transfer = Object.assign(new BankTransaction(), {
      id: 1,
      amount: 500,
      transactionType: 'TransferToAccount',
      cashflowAccountId: CHECKING,
      creditAccountId: SAVINGS,
      cashflowAccount: { name: 'Checking' },
      creditAccount: { name: 'Savings' },
    });

    const viewFrom = (accountId: number): any => {
      const transformer = new GetMatchedTransactionCashflowTransformer();
      transformer.setContext({ i18n: { t: (key: string) => key } } as any);
      transformer.setOptions({ accountId });
      return transformer;
    };

    it('is money out on the account it was sent from', () => {
      const view = viewFrom(CHECKING);
      expect(view.transactionNormal(transfer)).toBe('credit');
      expect(view.transsactionTypeFormatted(transfer)).toBe(
        'transaction_type.transfer_to_account (Savings)',
      );
    });

    it('is money in on the account it was sent to', () => {
      const view = viewFrom(SAVINGS);
      expect(view.transactionNormal(transfer)).toBe('debit');
      expect(view.transsactionTypeFormatted(transfer)).toBe(
        'transaction_type.transfer_from_account (Checking)',
      );
    });
  });
});
