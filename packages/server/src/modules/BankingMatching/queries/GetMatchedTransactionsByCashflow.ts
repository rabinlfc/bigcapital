import type { Knex } from 'knex';
import { GetMatchedTransactionsByType } from './GetMatchedTransactionsByType';
import { GetMatchedTransactionCashflowTransformer } from './GetMatchedTransactionCashflowTransformer';
import { GetMatchedTransactionsFilter, MatchedTransactionPOJO } from '../types';
import { BankTransaction } from '@/modules/BankingTransactions/models/BankTransaction';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { CASHFLOW_TRANSACTION_TYPE } from '@/modules/BankingTransactions/constants';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { Inject, Injectable } from '@nestjs/common';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class GetMatchedTransactionsByCashflow extends GetMatchedTransactionsByType {
  constructor(
    private readonly transformer: TransformerInjectable,

    @Inject(BankTransaction.name)
    private readonly bankTransactionModel: TenantModelProxy<
      typeof BankTransaction
    >,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {
    super();
  }

  /**
   * Posted cashflows still open on the given bank account. A transfer moves
   * money between two bank accounts and shows up on both statements, so being
   * tied to the other account's feed doesn't make it unavailable on this one.
   */
  private availableCashflows(accountId: number, trx?: Knex.Transaction) {
    const cashflows = this.bankTransactionModel();
    const accountFeedIds = this.uncategorizedBankTransactionModel()
      .query()
      .select('id')
      .where('accountId', accountId);

    return cashflows
      .query(trx)
      .modify('published')
      .where((query) => {
        query
          .where('cashflowAccountId', accountId)
          .orWhere('creditAccountId', accountId);
      })
      .whereNotExists(
        cashflows
          .relatedQuery('categorizedBankTransactions')
          .where('accountId', accountId),
      )
      .whereNotExists(
        cashflows
          .relatedQuery('matchedBankTransaction')
          .whereIn('uncategorizedTransactionId', accountFeedIds),
      )
      .whereNotExists(
        cashflows
          .relatedQuery('reconciliationTransactions')
          .where('accountId', accountId),
      )
      .withGraphFetched('[cashflowAccount, creditAccount]');
  }

  /** Presents the cashflows as seen from the given bank account. */
  private transform(cashflows: any, accountId: number) {
    return this.transformer.transform(
      cashflows,
      new GetMatchedTransactionCashflowTransformer(),
      { accountId },
    );
  }

  /**
   * Lists cashflows eligible for a bank feed match in the requested period.
   */
  async getMatchedTransactions(
    filter: Omit<GetMatchedTransactionsFilter, 'transactionType'>,
  ) {
    const query = this.availableCashflows(filter.accountId);
    if (filter.fromDate) query.where('date', '>=', filter.fromDate);
    if (filter.toDate) query.where('date', '<=', filter.toDate);

    return this.transform(
      await query.orderBy('date', 'DESC'),
      filter.accountId,
    );
  }

  /**
   * Lists the open transfers in or out of the given bank account.
   * @param {number} accountId - The bank account of the feed.
   * @param {string} fromDate - Inclusive start day.
   * @param {string} toDate - Exclusive end day.
   */
  async getTransfers(
    accountId: number,
    fromDate: string,
    toDate: string,
  ): Promise<Array<MatchedTransactionPOJO>> {
    const transfers = await this.availableCashflows(accountId)
      .whereIn('transactionType', [
        CASHFLOW_TRANSACTION_TYPE.TRANSFER_TO_ACCOUNT,
        CASHFLOW_TRANSACTION_TYPE.TRANSFER_FROM_ACCOUNT,
      ])
      .where('date', '>=', fromDate)
      .where('date', '<', toDate);

    return this.transform(transfers, accountId) as Promise<
      Array<MatchedTransactionPOJO>
    >;
  }

  /** Locks the selected cashflow so a concurrent delete cannot orphan the match. */
  async getMatchedTransaction(
    transactionId: number,
    trx?: Knex.Transaction,
    accountId?: number,
  ) {
    const query = this.availableCashflows(accountId, trx).findById(
      transactionId,
    );
    if (trx) query.forUpdate();
    return this.transform(await query.throwIfNotFound(), accountId);
  }
}
