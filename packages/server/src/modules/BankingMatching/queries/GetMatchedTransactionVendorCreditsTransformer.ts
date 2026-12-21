import { Transformer } from '@/modules/Transformer/Transformer';

/**
 * Presents an open vendor credit as a bank match candidate. Matching refunds
 * the remaining credit into the bank account, so it pairs with deposits.
 */
export class GetMatchedTransactionVendorCreditsTransformer extends Transformer {
  /**
   * Include these attributes to vendor credit object.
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
   * Retrieve the reference number of the vendor credit.
   */
  protected referenceNo(vendorCredit) {
    return vendorCredit.referenceNo;
  }

  /**
   * Retrieve the remaining credit, the amount a match refunds.
   */
  protected amount(vendorCredit) {
    return vendorCredit.creditsRemaining;
  }

  /**
   * Retrieve the formatted remaining credit.
   */
  protected amountFormatted(vendorCredit) {
    return this.formatNumber(vendorCredit.creditsRemaining, {
      currencyCode: vendorCredit.currencyCode,
      money: true,
    });
  }

  /**
   * Retrieve the vendor credit number.
   */
  protected transactionNo(vendorCredit) {
    return vendorCredit.vendorCreditNumber;
  }

  /**
   * Retrieve the date of the vendor credit.
   */
  protected date(vendorCredit) {
    return vendorCredit.vendorCreditDate;
  }

  /**
   * Retrieve the formatted date of the vendor credit.
   */
  protected dateFormatted(vendorCredit) {
    return this.formatDate(vendorCredit.vendorCreditDate);
  }

  /**
   * Retrieve the transaction id of the vendor credit.
   */
  protected transactionId(vendorCredit) {
    return vendorCredit.id;
  }

  /**
   * Retrieve the vendor credit transaction type.
   */
  protected transactionType() {
    return 'VendorCredit';
  }

  /**
   * Retrieve the vendor credit formatted transaction type.
   */
  protected transsactionTypeFormatted() {
    return this.context.i18n.t('transaction_type.vendor_credit');
  }

  /**
   * A refund brings money into the bank account, so it is a debit to the
   * bank side and pairs with deposits.
   */
  protected transactionNormal() {
    return 'debit';
  }

  /**
   * Retrieve the match transaction reference id.
   */
  protected referenceId(vendorCredit) {
    return vendorCredit.id;
  }

  /**
   * Retrieve the match transaction reference type.
   */
  protected referenceType() {
    return 'VendorCredit';
  }
}
