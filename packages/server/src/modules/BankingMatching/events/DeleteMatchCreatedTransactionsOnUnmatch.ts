import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Knex } from 'knex';
import { IBankTransactionUnmatchedEventPayload } from '../types';
import { MatchedBankTransaction } from '../models/MatchedBankTransaction';
import { events } from '@/common/events/events';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { DeleteBillPayment } from '@/modules/BillPayments/commands/DeleteBillPayment.service';
import { DeletePaymentReceivedService } from '@/modules/PaymentReceived/commands/DeletePaymentReceived.service';
import { DeleteRefundVendorCreditService } from '@/modules/VendorCreditsRefund/commands/DeleteRefundVendorCredit.service';
import { DeleteRefundCreditNoteService } from '@/modules/CreditNoteRefunds/commands/DeleteRefundCreditNote.service';

/**
 * Matching an invoice, a bill, a vendor credit or a credit note creates a
 * payment received, a bill payment or a refund for the bank line. Those types can't be matched directly, so a link to one always
 * comes from such a match: when the last bank line linked to it is unmatched,
 * the created payment or refund is deleted so the books don't keep it.
 */
@Injectable()
export class DeleteMatchCreatedTransactionsOnUnmatch {
  constructor(
    private readonly deleteBillPayment: DeleteBillPayment,
    private readonly deletePaymentReceived: DeletePaymentReceivedService,
    private readonly deleteRefundVendorCredit: DeleteRefundVendorCreditService,
    private readonly deleteRefundCreditNote: DeleteRefundCreditNoteService,

    @Inject(MatchedBankTransaction.name)
    private readonly matchedBankTransactionModel: TenantModelProxy<
      typeof MatchedBankTransaction
    >,
  ) {}

  /**
   * Deletes the payments and refunds created by the removed matches.
   * @param {IBankTransactionUnmatchedEventPayload} payload
   */
  @OnEvent(events.bankMatch.onUnmatched, { suppressErrors: false })
  public async handleUnmatched({
    matches = [],
    trx,
  }: IBankTransactionUnmatchedEventPayload) {
    for (const { referenceType, referenceId } of matches) {
      const deleteCreated = this.deleters[referenceType];
      if (!deleteCreated) continue;

      // Other bank lines matched together with this one still use it.
      if (await this.isStillMatched(referenceType, referenceId, trx)) continue;

      await deleteCreated(referenceId, trx);
    }
  }

  /**
   * Deleters of the transactions a match creates, by reference type.
   */
  private get deleters(): Record<
    string,
    (id: number, trx?: Knex.Transaction) => Promise<void>
  > {
    return {
      PaymentReceive: (id, trx) =>
        this.deletePaymentReceived.deletePaymentReceive(id, trx),
      BillPayment: (id, trx) =>
        this.deleteBillPayment.deleteBillPayment(id, trx),
      RefundVendorCredit: (id, trx) =>
        this.deleteRefundVendorCredit.deleteRefundVendorCreditRefund(id, trx),
      RefundCreditNote: (id, trx) =>
        this.deleteRefundCreditNote.deleteCreditNoteRefund(id, trx),
    };
  }

  private async isStillMatched(
    referenceType: string,
    referenceId: number,
    trx?: Knex.Transaction,
  ): Promise<boolean> {
    const found = await this.matchedBankTransactionModel()
      .query(trx)
      .findOne({ referenceType, referenceId });
    return !!found;
  }
}
