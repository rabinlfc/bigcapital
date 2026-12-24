import knex, { Knex } from 'knex';
import { Bill } from '@/modules/Bills/models/Bill';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { BillPayment } from '@/modules/BillPayments/models/BillPayment';
import { CreditNote } from '@/modules/CreditNotes/models/CreditNote';
import { Expense } from '@/modules/Expenses/models/Expense.model';
import { InventoryAdjustment } from '@/modules/InventoryAdjutments/models/InventoryAdjustment';
import { Item } from '@/modules/Items/models/Item';
import { PaymentReceived } from '@/modules/PaymentReceived/models/PaymentReceived';
import { RecurringInvoice } from '@/modules/RecurringInvoices/models/RecurringInvoice';
import { SaleEstimate } from '@/modules/SaleEstimates/models/SaleEstimate';
import { SaleReceipt } from '@/modules/SaleReceipts/models/SaleReceipt';
import { VendorCredit } from '@/modules/VendorCredit/models/VendorCredit';
import { DynamicFilter } from './DynamicFilter';
import { DynamicFilterAdvancedFilter } from './DynamicFilterAdvancedFilter';
import { DynamicFilterSortBy } from './DynamicFilterSortBy';

describe('bills and invoices advanced filter', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex({ client: 'mysql2' });
  });

  afterAll(async () => {
    await db.destroy();
  });

  const build = (
    model: any,
    roles: [string, string, string][],
    sortBy?: string,
  ) => {
    const filter = new DynamicFilter(model);

    if (sortBy) filter.setFilter(new DynamicFilterSortBy(sortBy, 'desc'));

    filter.setFilter(
      new DynamicFilterAdvancedFilter(
        roles.map(([fieldKey, comparator, value], index) => ({
          fieldKey,
          comparator,
          value,
          condition: 'and',
          index: index + 1,
        })),
      ),
    );
    const { sql, bindings } = model
      .query(db)
      .onBuild((builder) => filter.buildQuery()(builder))
      .toKnexQuery()
      .toSQL();

    return { sql, bindings };
  };

  describe.each([
    { model: Bill, field: 'vendor', fk: '`bills`.`vendorId`' },
    {
      model: SaleInvoice,
      field: 'customer',
      fk: '`sales_invoices`.`customerId`',
    },
  ])('$field', ({ model, field, fk }) => {
    it('filters by the contact name', () => {
      const { sql, bindings } = build(model, [[field, 'contain', 'darby']]);

      expect(sql).toContain(`${fk} in (select \`contacts\`.\`id\``);
      expect(sql).toContain('`contacts`.`display_name` like ?');
      expect(bindings).toEqual(['%darby%']);
    });

    it('excludes by the contact name', () => {
      const { sql } = build(model, [[field, 'not_contain', 'darby']]);

      expect(sql).toContain(`${fk} not in (select`);
      expect(sql).toContain('`contacts`.`display_name` like ?');
    });

    it('matches the id only with whole numbers', () => {
      expect(build(model, [[field, 'equal', '12']]).sql).toContain(
        '`contacts`.`id` = ?',
      );
      expect(build(model, [[field, 'equal', '12 Main']]).sql).not.toContain(
        '`contacts`.`id` = ?',
      );
    });

    it('joins the contacts once if sorted by the same field', () => {
      const { sql } = build(model, [[field, 'contain', 'darby']], field);

      expect(sql.match(/ join /g)).toHaveLength(1);
    });
  });

  it.each([
    ['equal', '='],
    ['bigger_than', '>'],
    ['bigger_or_equal', '>='],
    ['smaller_than', '<'],
    ['smaller_or_equal', '<='],
  ])('filters the amount by %s', (comparator, operator) => {
    const { sql, bindings } = build(Bill, [['amount', comparator, '1,250.5']]);

    expect(sql).toContain(`\`bills\`.\`amount\` ${operator} ?`);
    expect(bindings).toEqual(['1250.5']);
  });

  it('matches nothing by a non-numeric amount', () => {
    expect(build(Bill, [['amount', 'equal', 'abc']]).sql).toContain('1 = 0');
  });

  it('filters invoices by the calculated due amount', () => {
    const { sql } = build(SaleInvoice, [['due_amount', 'bigger_than', '0']]);

    expect(sql).toContain('GREATEST(');
    expect(sql).not.toContain('`due_amount`');
  });

  it.each([
    { model: Bill, id: '`bills`.`id`', reference: 'Bill' },
    {
      model: SaleInvoice,
      id: '`sales_invoices`.`id`',
      reference: 'SaleInvoice',
    },
  ])('filters by the account of the $reference lines', (item) => {
    const { sql, bindings } = build(item.model, [['account', 'equal', '12']]);

    expect(sql).toContain(
      `${item.id} in (select \`items_entries\`.\`reference_id\``,
    );
    expect(bindings).toEqual([item.reference, '12']);
  });

  it('filters by the whole day', () => {
    expect(build(Bill, [['bill_date', 'in', '2026/01/31']]).bindings).toEqual([
      '2026-01-31 00:00:00',
      '2026-01-31 23:59:59',
    ]);
    expect(
      build(Bill, [['bill_date', 'after', '2026/01/31']]).bindings,
    ).toEqual(['2026-01-31 23:59:59']);
    expect(
      build(Bill, [['bill_date', 'before', '2026/01/31']]).bindings,
    ).toEqual(['2026-01-31 00:00:00']);
  });

  it('keeps the empty columns with the negative text comparators', () => {
    const { sql } = build(Bill, [['reference_no', 'not_contain', 'x']]);

    expect(sql).toContain('not `bills`.`reference_no` like ?');
    expect(sql).toContain('`bills`.`reference_no` is null');
  });

  it.each([
    BillPayment,
    CreditNote,
    Expense,
    InventoryAdjustment,
    Item,
    PaymentReceived,
    RecurringInvoice,
    SaleEstimate,
    SaleReceipt,
    VendorCredit,
  ])('resolves the relation fields of %p', (model: any) => {
    const relationKeys = Object.keys(model.meta.fields).filter(
      (key) => model.meta.fields[key].fieldType === 'relation',
    );
    expect(relationKeys.length).toBeGreaterThan(0);

    relationKeys.forEach((key) => {
      const { sql } = build(model, [[key, 'equal', 'cash']]);

      expect(sql).toContain(' in (select ');
      expect(sql).not.toContain('undefined');
    });
  });
});
