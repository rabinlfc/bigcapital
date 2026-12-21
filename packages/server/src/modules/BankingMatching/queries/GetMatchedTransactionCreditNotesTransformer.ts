import { Transformer } from '@/modules/Transformer/Transformer';

/**
 * Presents an open credit note as a bank match candidate. Matching refunds
 * the remaining credit to the customer out of the bank account, so it pairs
 * with withdrawals.
 */
export class GetMatchedTransactionCreditNotesTransformer extends Transformer {
  /**
   * Include these attributes to credit note object.
   * @returns {Array}
   */
  public includeAttributes = (): string[] => {
    return [
      'referenceNo',
      'amount',
      'amountFormatted',
      'transactionNo',
      'date',
      'dateFormatted',
      'transactionId',
      'transactionType',
      'transsactionTypeFormatted',
      'transactionNormal',
      'referenceId',
      'referenceType',
    ];
  };

  /**
   * Exclude all attributes.
   * @returns {Array<string>}
   */
  public excludeAttributes = (): string[] => {
    return ['*'];
  };

  /**
   * Retrieve the reference number of the credit note.
   */
  protected referenceNo(creditNote) {
    return creditNote.referenceNo;
  }

  /**
   * Retrieve the remaining credit, the amount a match refunds.
   */
  protected amount(creditNote) {
    return creditNote.creditsRemaining;
  }

  /**
   * Retrieve the formatted remaining credit.
   */
  protected amountFormatted(creditNote) {
    return this.formatNumber(creditNote.creditsRemaining, {
      currencyCode: creditNote.currencyCode,
      money: true,
    });
  }

  /**
   * Retrieve the credit note number.
   */
  protected transactionNo(creditNote) {
    return creditNote.creditNoteNumber;
  }

  /**
   * Retrieve the date of the credit note.
   */
  protected date(creditNote) {
    return creditNote.creditNoteDate;
  }

  /**
   * Retrieve the formatted date of the credit note.
   */
  protected dateFormatted(creditNote) {
    return this.formatDate(creditNote.creditNoteDate);
  }

  /**
   * Retrieve the transaction id of the credit note.
   */
  protected transactionId(creditNote) {
    return creditNote.id;
  }

  /**
   * Retrieve the credit note transaction type.
   */
  protected transactionType() {
    return 'CreditNote';
  }

  /**
   * Retrieve the credit note formatted transaction type.
   */
  protected transsactionTypeFormatted() {
    return this.context.i18n.t('transaction_type.credit_note');
  }

  /**
   * A refund pays money out of the bank account, so it is a credit to the
   * bank side and pairs with withdrawals.
   */
  protected transactionNormal() {
    return 'credit';
  }

  /**
   * Retrieve the match transaction reference id.
   */
  protected referenceId(creditNote) {
    return creditNote.id;
  }

  /**
   * Retrieve the match transaction reference type.
   */
  protected referenceType() {
    return 'CreditNote';
  }
}
