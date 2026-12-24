import knex, { Knex } from 'knex';
import { Bill } from './Bill';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { VendorCredit } from '@/modules/VendorCredit/models/VendorCredit';

describe('groupByStatus modifier', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex({ client: 'mysql2' });
  });

  afterAll(async () => {
    await db.destroy();
  });

  it.each([
    ['bills', Bill, 'BILLS.DUE_DATE'],
    ['invoices', SaleInvoice, 'SALES_INVOICES.DUE_DATE'],
  ])(
    'orders the %s groups before the list sorting',
    (_name, model, dueDate) => {
      const sql = (model as typeof Bill)
        .query(db)
        .modify('groupByStatus')
        .orderBy('created_at', 'desc')
        .toKnexQuery()
        .toSQL().sql;

      expect(sql).toContain(`${dueDate} < ? THEN 0`);
      expect(sql).not.toContain(`THEN ${dueDate}`);
      expect(sql.indexOf('CASE')).toBeLessThan(
        sql.indexOf('`created_at` desc'),
      );
    },
  );

  it('orders the unpaid bills by the due date once requested', () => {
    const sql = Bill.query(db)
      .modify('groupByStatus', true)
      .toKnexQuery()
      .toSQL().sql;

    expect(sql).toContain('THEN BILLS.DUE_DATE');
  });

  it('orders the open vendor credits before the closed ones', () => {
    const sql = VendorCredit.query(db)
      .modify('groupByStatus')
      .toKnexQuery()
      .toSQL().sql;

    expect(sql).toContain('<= 0 THEN 1');
  });
});
