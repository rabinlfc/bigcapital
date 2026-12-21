import { Transformer } from '@/modules/Transformer/Transformer';
import {
  CASHFLOW_TRANSACTION_TYPE,
  CashflowTransactionTypes,
} from '@/modules/BankingTransactions/constants';

/**
 * Presents a cashflow as a bank match candidate, from the point of view of the
 * bank account given in the `accountId` option.
 */
export class GetMatchedTransactionCashflowTransformer extends Transformer {
  /**
   * Include these attributes to sale credit note object.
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
      'transactionNo',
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
   * Retrieve the invoice reference number.
   * @returns {string}
   */
  protected referenceNo(invoice) {
    return invoice.referenceNo;
  }

  /**
   * Retrieve the transaction amount.
   * @param transaction
   * @returns {number}
   */
  protected amount(transaction) {
    return transaction.amount;
  }

  /**
   * Retrieve the transaction formatted amount.
   * @param transaction
   * @returns {string}
   */
  protected amountFormatted(transaction) {
    return this.formatNumber(transaction.amount, {
      currencyCode: transaction.currencyCode,
      money: true,
    });
  }

  /**
   * Retrieve the date of the invoice.
   * @param invoice
   * @returns {Date}
   */
  protected date(transaction) {
    return transaction.date;
  }

  /**
   * Format the date of the invoice.
   * @param invoice
   * @returns {string}
   */
  protected dateFormatted(transaction) {
    return this.formatDate(transaction.date);
  }

  /**
   * Retrieve the transaction ID of the invoice.
   * @param invoice
   * @returns {number}
   */
  protected transactionId(transaction) {
    return transaction.id;
  }

  /**
   * Retrieve the invoice transaction number.
   * @param invoice
   * @returns {string}
   */
  protected transactionNo(transaction) {
    return transaction.transactionNumber;
  }

  /**
   * Retrieve the invoice transaction type.
   * @param invoice
   * @returns {String}
   */
  protected transactionType(transaction) {
    return transaction.transactionType;
  }

  /**
   * Detarmines whether the bank account is the other side of the cashflow, i.e.
   * a transfer recorded from the account on the other end.
   * @param transaction
   * @returns {boolean}
   */
  private isOtherSide(transaction): boolean {
    const accountId = this.options?.accountId;

    return (
      accountId != null &&
      transaction.cashflowAccountId !== accountId &&
      transaction.creditAccountId === accountId
    );
  }

  /**
   * Detarmines whether the cashflow takes money out of the bank account.
   * @param transaction
   * @returns {boolean}
   */
  private isMoneyOut(transaction): boolean {
    return this.isOtherSide(transaction)
      ? transaction.isCashDebit
      : transaction.isCashCredit;
  }

  /**
   * Retrieve the formatted transaction type. Transfers name the account on the
   * other end, e.g. `Transfer to account (Savings)`.
   * @param transaction
   * @returns {string}
   */
  protected transsactionTypeFormatted(transaction) {
    const { TRANSFER_TO_ACCOUNT, TRANSFER_FROM_ACCOUNT } =
      CASHFLOW_TRANSACTION_TYPE;
    const isTransfer = [TRANSFER_TO_ACCOUNT, TRANSFER_FROM_ACCOUNT].includes(
      transaction.transactionType,
    );
    if (!isTransfer) {
      return this.context.i18n.t(
        CashflowTransactionTypes[transaction.transactionType],
      );
    }
    const type = this.isMoneyOut(transaction)
      ? TRANSFER_TO_ACCOUNT
      : TRANSFER_FROM_ACCOUNT;
    const label = this.context.i18n.t(CashflowTransactionTypes[type]);
    const otherAccount = this.isOtherSide(transaction)
      ? transaction.cashflowAccount
      : transaction.creditAccount;

    return otherAccount?.name ? `${label} (${otherAccount.name})` : label;
  }

  /**
   * Retrieve the cashflow transaction normal (credit or debit) on the bank account.
   * @param transaction
   * @returns {string}
   */
  protected transactionNormal(transaction) {
    return this.isMoneyOut(transaction) ? 'credit' : 'debit';
  }

  /**
   * Retrieves the cashflow transaction reference id.
   * @param transaction
   * @returns {number}
   */
  protected referenceId(transaction) {
    return transaction.id;
  }

  /**
   * Retrieves the cashflow transaction reference type.
   * @returns {string}
   */
  protected referenceType() {
    return 'CashflowTransaction';
  }
}
