import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { first } from 'lodash';
import { GetMatchedTransactionVendorCreditsTransformer } from './GetMatchedTransactionVendorCreditsTransformer';
import {
  GetMatchedTransactionsFilter,
  IMatchTransactionDTO,
  MatchedTransactionPOJO,
} from '../types';
import { GetMatchedTransactionsByType } from './GetMatchedTransactionsByType';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { VendorCredit } from '@/modules/VendorCredit/models/VendorCredit';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { CreateRefundVendorCredit } from '@/modules/VendorCreditsRefund/commands/CreateRefundVendorCredit.service';

/**
 * Matches bank deposits to open vendor credits. Matching records the deposit
 * as a refund of the remaining credit into the bank account.
 */
@Injectable()
export class GetMatchedTransactionsByVendorCredits extends GetMatchedTransactionsByType {
  constructor(
    private readonly createRefundVendorCredit: CreateRefundVendorCredit,
    private readonly transformer: TransformerInjectable,

    @Inject(VendorCredit.name)
    private readonly vendorCreditModel: TenantModelProxy<typeof VendorCredit>,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {
    super();
  }

  /**
   * Retrieves the published vendor credits that still have credit to refund.
   * @param {GetMatchedTransactionsFilter} filter
   */
  public async getMatchedTransactions(filter: GetMatchedTransactionsFilter) {
    const vendorCredits = await this.vendorCreditModel()
      .query()
      .onBuild((q) => {
        q.modify('open');

        if (filter.fromDate) {
          q.where('vendorCreditDate', '>=', filter.fromDate);
        }
        if (filter.toDate) {
          q.where('vendorCreditDate', '<=', filter.toDate);
        }
        q.orderBy('vendorCreditDate', 'DESC');
      });

    return this.transformer.transform(
      vendorCredits,
      new GetMatchedTransactionVendorCreditsTransformer(),
    );
  }

  /**
   * Retrieves the given vendor credit as a matched transaction.
   * @param {number} transactionId
   * @param {Knex.Transaction} trx
   * @returns {Promise<MatchedTransactionPOJO>}
   */
  public async getMatchedTransaction(
    transactionId: number,
    trx?: Knex.Transaction,
  ): Promise<MatchedTransactionPOJO> {
    const vendorCredit = await this.vendorCreditModel()
      .query(trx)
      .findById(transactionId)
      .modify('published')
      .throwIfNotFound();

    return this.transformer.transform(
      vendorCredit,
      new GetMatchedTransactionVendorCreditsTransformer(),
    );
  }

  /**
   * Links the bank lines to the vendor credit, refunds its remaining credit
   * into the bank account and links the lines to that refund too, so the
   * refund's postings show as matched in the bank register.
   * @param {Array<number>} uncategorizedTransactionIds
   * @param {IMatchTransactionDTO} matchTransactionDTO
   * @param {Knex.Transaction} trx
   */
  public async createMatchedTransaction(
    uncategorizedTransactionIds: Array<number>,
    matchTransactionDTO: IMatchTransactionDTO,
    trx?: Knex.Transaction,
  ): Promise<void> {
    await super.createMatchedTransaction(
      uncategorizedTransactionIds,
      matchTransactionDTO,
      trx,
    );
    const uncategorizedTransaction =
      await this.uncategorizedBankTransactionModel()
        .query(trx)
        .findById(first(uncategorizedTransactionIds))
        .throwIfNotFound();

    const vendorCredit = await this.vendorCreditModel()
      .query(trx)
      .findById(matchTransactionDTO.referenceId)
      .throwIfNotFound();

    const refundVendorCredit = await this.createRefundVendorCredit.createRefund(
      vendorCredit.id,
      {
        amount: vendorCredit.creditsRemaining,
        depositAccountId: uncategorizedTransaction.accountId,
        date: uncategorizedTransaction.date as Date,
        exchangeRate: 1,
        description: uncategorizedTransaction.description || undefined,
        branchId: vendorCredit.branchId || undefined,
      },
      trx,
    );
    await super.createMatchedTransaction(
      uncategorizedTransactionIds,
      {
        referenceType: 'RefundVendorCredit',
        referenceId: refundVendorCredit.id,
      },
      trx,
    );
  }
}
