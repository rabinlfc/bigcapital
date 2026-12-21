import { Knex } from 'knex';
import { uniq, uniqBy } from 'lodash';
import { Inject, Injectable } from '@nestjs/common';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { UnitOfWork } from '@/modules/Tenancy/TenancyDB/UnitOfWork.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { ExcludeBankTransactionService } from './ExcludeBankTransaction.service';
import { findSurplusDuplicates } from './findSurplusDuplicates';

@Injectable()
export class ExcludeDuplicateBankTransactionsService {
  constructor(
    private readonly excludeBankTransaction: ExcludeBankTransactionService,
    private readonly uow: UnitOfWork,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {}

  /**
   * Excludes the repeated copies among all the feed lines of a bank account.
   * @param {number} accountId - Bank account id.
   * @returns {Promise<{ excludedCount: number }>}
   */
  public excludeAccountDuplicates(
    accountId: number,
  ): Promise<{ excludedCount: number }> {
    return this.uow.withTransaction(async (trx) => {
      const ids = await this.getSurplusIds(accountId, trx);
      await this.excludeAll(ids, trx);
      return { excludedCount: ids.length };
    });
  }

  /**
   * Excludes the lines of a new batch that repeat lines the account already has.
   * Older lines stay untouched, so a copy the user restored isn't excluded again.
   * @param {string} batch - Batch of the sync or import.
   * @param {Knex.Transaction} trx - Transaction that created the batch, if open.
   * @returns {Promise<void>}
   */
  public excludeBatchDuplicates(
    batch: string,
    trx?: Knex.Transaction,
  ): Promise<void> {
    return this.uow.withTransaction(async (trx) => {
      const lines = await this.uncategorizedBankTransactionModel()
        .query(trx)
        .select('id', 'accountId', 'date')
        .where('batch', batch)
        .modify('notPending');

      const batchIds = new Set(lines.map((line) => line.id));

      for (const accountId of uniq(lines.map((line) => line.accountId))) {
        const dates = lines
          .filter((line) => line.accountId === accountId)
          .map((line) => line.date);
        const ids = await this.getSurplusIds(
          accountId,
          trx,
          uniqBy(dates, String),
        );

        await this.excludeAll(
          ids.filter((id) => batchIds.has(id)),
          trx,
        );
      }
    }, trx);
  }

  /** Finds the repeated copies of the account, optionally on some dates only. */
  private async getSurplusIds(
    accountId: number,
    trx: Knex.Transaction,
    dates?: (Date | string)[],
  ): Promise<number[]> {
    const transactions = await this.uncategorizedBankTransactionModel()
      .query(trx)
      .where('accountId', accountId)
      .modify('notPending')
      .onBuild((query) => {
        if (dates) query.whereIn('date', dates);
      })
      .withGraphFetched('matchedBankTransactions');

    return findSurplusDuplicates(
      transactions.map((transaction) => ({
        id: transaction.id,
        date: transaction.date,
        amount: transaction.amount,
        description: transaction.description,
        payee: transaction.payee,
        referenceNo: transaction.referenceNo,
        currencyCode: transaction.currencyCode,
        batch: transaction.batch,
        isExcluded: transaction.isExcluded,
        isUsed:
          !!transaction.categorized ||
          transaction.matchedBankTransactions.length > 0,
      })),
    );
  }

  /** Excludes the lines one by one, since each updates the account's counter. */
  private async excludeAll(ids: number[], trx: Knex.Transaction) {
    for (const id of ids) {
      await this.excludeBankTransaction.excludeBankTransaction(id, trx);
    }
  }
}
