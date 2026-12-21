import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { ValidateTransactionMatched } from '../commands/ValidateTransactionsMatched.service';
import { IRefundVendorCreditDeletingPayload } from '@/modules/VendorCreditsRefund/types/VendorCreditRefund.types';
import { events } from '@/common/events/events';

@Injectable()
export class ValidateMatchingOnRefundVendorCreditDeleteSubscriber {
  constructor(
    private readonly validateNoMatchingLinkedService: ValidateTransactionMatched,
  ) {}

  /**
   * Prevents deleting a vendor credit refund that is matched to a bank line;
   * the bank line has to be unmatched first.
   * @param {IRefundVendorCreditDeletingPayload}
   */
  @OnEvent(events.vendorCredit.onRefundDeleting, { suppressErrors: false })
  public async validateMatchingOnRefundDeleting({
    refundCreditId,
    trx,
  }: IRefundVendorCreditDeletingPayload) {
    await this.validateNoMatchingLinkedService.validateTransactionNoMatchLinking(
      'RefundVendorCredit',
      refundCreditId,
      trx,
    );
  }
}
