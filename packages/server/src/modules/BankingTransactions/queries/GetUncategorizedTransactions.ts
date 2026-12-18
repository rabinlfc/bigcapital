import { Inject, Injectable } from '@nestjs/common';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { UncategorizedBankTransaction } from '../models/UncategorizedBankTransaction';
import { UncategorizedTransactionTransformer } from '../../BankingCategorize/commands/UncategorizedTransaction.transformer';
import { GetUncategorizedTransactionsQueryDto } from '../dtos/GetUncategorizedTransactionsQuery.dto';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { findDuplicateTransactions } from './findDuplicateTransactions';

@Injectable()
export class GetUncategorizedTransactions {
  /**
   * @param {TransformerInjectable} transformer
   * @param {UncategorizedBankTransaction.name} uncategorizedBankTransactionModel
   */
  constructor(
    private readonly transformer: TransformerInjectable,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {}

  /**
   * Retrieves the uncategorized cashflow transactions.
   * @param {number} accountId - Account Id.
   * @param {IGetUncategorizedTransactionsQuery} query - Query.
   */
  public async getTransactions(
    accountId: number,
    query: GetUncategorizedTransactionsQueryDto,
  ) {
    // Parsed query with default values.
    const _query = {
      page: 1,
      pageSize: 20,
      ...query,
    };
    const { results, pagination } =
      await this.uncategorizedBankTransactionModel()
        .query()
        .onBuild((q) => {
          q.where('accountId', accountId);
          q.where('categorized', false);

          q.modify('notExcluded');
          q.modify('notPending');

          q.withGraphFetched('account');
          q.withGraphFetched('recognizedTransaction.assignAccount');

          q.withGraphJoined('matchedBankTransactions');

          q.whereNull('matchedBankTransactions.id');
          q.orderBy('date', 'DESC');

          if (_query.minDate) {
            q.modify('fromDate', _query.minDate);
          }
          if (_query.maxDate) {
            q.modify('toDate', _query.maxDate);
          }
          if (_query.minAmount) {
            q.modify('minAmount', _query.minAmount);
          }
          if (_query.maxAmount) {
            q.modify('maxAmount', _query.maxAmount);
          }
          if (_query.description) {
            q.modify('descriptionContains', _query.description);
          }
        })
        .pagination(_query.page - 1, _query.pageSize);

    const transformed = await this.transformer.transform(
      results,
      new UncategorizedTransactionTransformer(),
    );
    const duplicates = await this.getDuplicates(accountId, results);
    const data = transformed.map((transaction) => {
      const duplicateOfId = duplicates.get(transaction.id) ?? null;
      return {
        ...transaction,
        isDuplicate: duplicateOfId != null,
        duplicateOfId,
      };
    });
    return {
      data,
      pagination,
    };
  }

  /**
   * Finds which of the given feed lines repeat an earlier line of the account,
   * whether that line is still uncategorized, categorized or excluded.
   * @param {number} accountId - Account Id.
   * @param {UncategorizedBankTransaction[]} transactions - Page of feed lines.
   * @returns {Promise<Map<number, number>>} Duplicate id to the original's id.
   */
  private async getDuplicates(
    accountId: number,
    transactions: UncategorizedBankTransaction[],
  ): Promise<Map<number, number>> {
    if (transactions.length === 0) return new Map();

    const dates = [...new Set(transactions.map((t) => t.date))];
    const amounts = [...new Set(transactions.map((t) => t.amount))];

    const candidates = await this.uncategorizedBankTransactionModel()
      .query()
      .select('id', 'date', 'amount', 'description')
      .where('accountId', accountId)
      .whereIn('date', dates)
      .whereIn('amount', amounts)
      .modify('notPending');

    return findDuplicateTransactions(transactions, candidates);
  }
}
