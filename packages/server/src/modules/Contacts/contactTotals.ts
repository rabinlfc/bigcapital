import { raw, RawBuilder } from 'objection';

/**
 * Money paid to the vendor of the current `contacts` row, net of refunds:
 * bill payments + published expenses - vendor credit refunds.
 *
 * All amounts are in the vendor currency, so the expenses recorded in another
 * currency are left out.
 */
export const vendorTotalPaid = (): RawBuilder =>
  raw(
    `(
      (SELECT COALESCE(SUM(??), 0) FROM ?? WHERE ?? = ??)
      + (SELECT COALESCE(SUM(??), 0) FROM ??
          WHERE ?? = ?? AND ?? = ?? AND ?? IS NOT NULL)
      - (SELECT COALESCE(SUM(??), 0) FROM ??
          INNER JOIN ?? ON ?? = ?? WHERE ?? = ??)
    )`,
    [
      'bills_payments.amount',
      'bills_payments',
      'bills_payments.vendorId',
      'contacts.id',

      'expenses_transactions.totalAmount',
      'expenses_transactions',
      'expenses_transactions.payeeId',
      'contacts.id',
      'expenses_transactions.currencyCode',
      'contacts.currencyCode',
      'expenses_transactions.publishedAt',

      'refund_vendor_credit_transactions.amount',
      'refund_vendor_credit_transactions',
      'vendor_credits',
      'vendor_credits.id',
      'refund_vendor_credit_transactions.vendorCreditId',
      'vendor_credits.vendorId',
      'contacts.id',
    ],
  );

/**
 * Money received from the customer of the current `contacts` row, net of
 * refunds: payments received + closed sale receipts - credit note refunds.
 */
export const customerTotalReceived = (): RawBuilder =>
  raw(
    `(
      (SELECT COALESCE(SUM(??), 0) FROM ?? WHERE ?? = ??)
      + (SELECT COALESCE(SUM(
            ??
            - IF(?? = 'amount', COALESCE(??, 0), ?? * COALESCE(??, 0) / 100)
            + COALESCE(??, 0)
          ), 0) FROM ?? WHERE ?? = ?? AND ?? IS NOT NULL)
      - (SELECT COALESCE(SUM(??), 0) FROM ??
          INNER JOIN ?? ON ?? = ?? WHERE ?? = ??)
    )`,
    [
      'payment_receives.amount',
      'payment_receives',
      'payment_receives.customerId',
      'contacts.id',

      // Mirrors the `total` attribute of the sale receipt model.
      'sales_receipts.amount',
      'sales_receipts.discountType',
      'sales_receipts.discount',
      'sales_receipts.amount',
      'sales_receipts.discount',
      'sales_receipts.adjustment',
      'sales_receipts',
      'sales_receipts.customerId',
      'contacts.id',
      'sales_receipts.closedAt',

      'refund_credit_note_transactions.amount',
      'refund_credit_note_transactions',
      'credit_notes',
      'credit_notes.id',
      'refund_credit_note_transactions.creditNoteId',
      'credit_notes.customerId',
      'contacts.id',
    ],
  );
