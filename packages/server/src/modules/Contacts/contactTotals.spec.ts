import { knex } from 'knex';
import { knexSnakeCaseMappers } from 'objection';
import { Customer } from '@/modules/Customers/models/Customer';
import { Vendor } from '@/modules/Vendors/models/Vendor';

describe('contact totals', () => {
  const db = knex({
    client: 'mysql2',
    ...knexSnakeCaseMappers({ upperCase: true }),
  });

  afterAll(() => db.destroy());

  it('sums the vendor bill payments and expenses, less the refunds', () => {
    const sql = (Vendor as any)
      .bindKnex(db)
      .query()
      .modify('withTotalPaid')
      .toKnexQuery()
      .toString();

    expect(sql).toContain('`BILLS_PAYMENTS`.`VENDOR_ID` = `CONTACTS`.`ID`');
    expect(sql).toContain('`EXPENSES_TRANSACTIONS`.`PUBLISHED_AT` IS NOT NULL');
    expect(sql).toMatch(/- \(SELECT .*`REFUND_VENDOR_CREDIT_TRANSACTIONS`/s);
    expect(sql).toContain('as `TOTAL_PAID`');
  });

  it('sums the customer payments and closed receipts, less the refunds', () => {
    const sql = (Customer as any)
      .bindKnex(db)
      .query()
      .modify('withTotalReceived')
      .toKnexQuery()
      .toString();

    expect(sql).toContain('`PAYMENT_RECEIVES`.`CUSTOMER_ID` = `CONTACTS`.`ID`');
    expect(sql).toContain('`SALES_RECEIPTS`.`CLOSED_AT` IS NOT NULL');
    expect(sql).toMatch(/- \(SELECT .*`REFUND_CREDIT_NOTE_TRANSACTIONS`/s);
    expect(sql).toContain('as `TOTAL_RECEIVED`');
  });
});
