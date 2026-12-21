import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { first } from 'lodash';
import { GetMatchedTransactionCreditNotesTransformer } from './GetMatchedTransactionCreditNotesTransformer';
import {
  GetMatchedTransactionsFilter,
  IMatchTransactionDTO,
  MatchedTransactionPOJO,
} from '../types';
import { GetMatchedTransactionsByType } from './GetMatchedTransactionsByType';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { CreditNote } from '@/modules/CreditNotes/models/CreditNote';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { CreateRefundCreditNoteService } from '@/modules/CreditNoteRefunds/commands/CreateRefundCreditNote.service';

/**
 * Matches bank withdrawals to open credit notes. Matching records the
 * withdrawal as a refund of the remaining credit paid out of the bank account.
 */
@Injectable()
export class GetMatchedTransactionsByCreditNotes extends GetMatchedTransactionsByType {
  constructor(
    private readonly createRefundCreditNote: CreateRefundCreditNoteService,
    private readonly transformer: TransformerInjectable,

    @Inject(CreditNote.name)
    private readonly creditNoteModel: TenantModelProxy<typeof CreditNote>,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {
    super();
  }

  /**
   * Retrieves the published credit notes that still have credit to refund.
   * @param {GetMatchedTransactionsFilter} filter
   */
  public async getMatchedTransactions(filter: GetMatchedTransactionsFilter) {
    const creditNotes = await this.creditNoteModel()
      .query()
      .onBuild((q) => {
        q.modify('open');

        if (filter.fromDate) {
          q.where('creditNoteDate', '>=', filter.fromDate);
        }
        if (filter.toDate) {
          q.where('creditNoteDate', '<=', filter.toDate);
        }
        q.orderBy('creditNoteDate', 'DESC');
      });

    return this.transformer.transform(
      creditNotes,
      new GetMatchedTransactionCreditNotesTransformer(),
    );
  }

  /**
   * Retrieves the given credit note as a matched transaction.
   * @param {number} transactionId
   * @param {Knex.Transaction} trx
   * @returns {Promise<MatchedTransactionPOJO>}
   */
  public async getMatchedTransaction(
    transactionId: number,
    trx?: Knex.Transaction,
  ): Promise<MatchedTransactionPOJO> {
    const creditNote = await this.creditNoteModel()
      .query(trx)
      .findById(transactionId)
      .modify('published')
      .throwIfNotFound();

    return this.transformer.transform(
      creditNote,
      new GetMatchedTransactionCreditNotesTransformer(),
    );
  }

  /**
   * Links the bank lines to the credit note, refunds its remaining credit out
   * of the bank account and links the lines to that refund too, so the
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

    const creditNote = await this.creditNoteModel()
      .query(trx)
      .findById(matchTransactionDTO.referenceId)
      .throwIfNotFound();

    const refundCreditNote =
      await this.createRefundCreditNote.createCreditNoteRefund(
        creditNote.id,
        {
          amount: creditNote.creditsRemaining,
          fromAccountId: uncategorizedTransaction.accountId,
          date: uncategorizedTransaction.date as Date,
          exchangeRate: 1,
          referenceNo: undefined,
          description: uncategorizedTransaction.description || undefined,
          branchId: creditNote.branchId || undefined,
        },
        trx,
      );
    await super.createMatchedTransaction(
      uncategorizedTransactionIds,
      {
        referenceType: 'RefundCreditNote',
        referenceId: refundCreditNote.id,
      },
      trx,
    );
  }
}
