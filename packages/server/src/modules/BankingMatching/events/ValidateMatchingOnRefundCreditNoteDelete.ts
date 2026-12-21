import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ValidateTransactionMatched } from '../commands/ValidateTransactionsMatched.service';
import { IRefundCreditNoteDeletingPayload } from '@/modules/CreditNoteRefunds/types/CreditNoteRefunds.types';
import { events } from '@/common/events/events';

@Injectable()
export class ValidateMatchingOnRefundCreditNoteDeleteSubscriber {
  constructor(
    private readonly validateNoMatchingLinkedService: ValidateTransactionMatched,
  ) {}

  /**
   * Prevents deleting a credit note refund that is matched to a bank line;
   * the bank line has to be unmatched first.
   * @param {IRefundCreditNoteDeletingPayload}
   */
  @OnEvent(events.creditNote.onRefundDeleting, { suppressErrors: false })
  public async validateMatchingOnRefundDeleting({
    refundCreditId,
    trx,
  }: IRefundCreditNoteDeletingPayload) {
    await this.validateNoMatchingLinkedService.validateTransactionNoMatchLinking(
      'RefundCreditNote',
      refundCreditId,
      trx,
    );
  }
}
