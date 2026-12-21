// `BALANCE` is qualified since the contacts table, which is joined once sorting
// by the customer, has the same column.

/**
 * Invoice total amount SQL expression that mirrors the `total` getter.
 */
export const SALE_INVOICE_TOTAL_SQL = `(
  COALESCE(SALES_INVOICES.BALANCE, 0)
  - CASE
      WHEN DISCOUNT_TYPE = 'amount' THEN COALESCE(DISCOUNT, 0)
      ELSE COALESCE(SALES_INVOICES.BALANCE, 0) * (COALESCE(DISCOUNT, 0) / 100)
    END
  + COALESCE(ADJUSTMENT, 0)
  + CASE WHEN IS_INCLUSIVE_TAX THEN 0 ELSE COALESCE(TAX_AMOUNT_WITHHELD, 0) END
)`;

/**
 * Invoice due amount SQL expression that mirrors the `dueAmount` getter.
 */
export const SALE_INVOICE_DUE_AMOUNT_SQL = `GREATEST(
  ${SALE_INVOICE_TOTAL_SQL}
  - COALESCE(PAYMENT_AMOUNT, 0)
  - COALESCE(WRITTENOFF_AMOUNT, 0)
  - COALESCE(CREDITED_AMOUNT, 0),
  0
)`;
