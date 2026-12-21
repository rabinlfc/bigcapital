import knex, { Knex } from 'knex';
import { ItemCategory } from '@/modules/ItemCategories/models/ItemCategory.model';
import { InventoryAdjustment } from '@/modules/InventoryAdjutments/models/InventoryAdjustment';
import { Bill } from '@/modules/Bills/models/Bill';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { DynamicFilter } from './DynamicFilter';
import { DynamicFilterSearch } from './DynamicFilterSearch';

describe('table keyword search', () => {
  let db: Knex;

  beforeAll(() => {
    db = knex({ client: 'mysql2' });
  });

  afterAll(async () => {
    await db.destroy();
  });

  it.each([
    { model: ItemCategory, columns: ['name', 'description'] },
    {
      model: InventoryAdjustment,
      columns: ['reference_no', 'reason', 'description'],
    },
  ])(
    'searches $model.tableName using bound values and grouped alternatives',
    ({ model, columns }) => {
      const keyword = "search' OR 1=1 --";
      const filter = new DynamicFilter(model);
      filter.setFilter(new DynamicFilterSearch(keyword));
      const query = db(model.tableName).where('id', 101);
      filter.buildQuery()(query);
      const { sql, bindings } = query.toSQL();

      expect(sql).not.toContain(keyword);
      expect(bindings).toContain(101);
      expect(
        bindings.filter((binding) => binding === `%${keyword}%`),
      ).toHaveLength(columns.length);
      for (const column of columns) {
        expect(sql.toLowerCase()).toContain(`\`${column}\` like ?`);
      }
      expect(sql.toLowerCase()).toContain(' or ');
      expect(sql.toLowerCase()).toContain('and (');
    },
  );

  describe.each([
    {
      model: Bill,
      contactColumn: '`bills`.`vendor_id`',
      amountColumn: '`bills`.`amount`',
    },
    {
      model: SaleInvoice,
      contactColumn: '`sales_invoices`.`customer_id`',
      amountColumn: '`sales_invoices`.`balance`',
    },
  ])('$model.tableName', ({ model, contactColumn, amountColumn }) => {
    // Goes through the Objection builder, as the list services do.
    const search = (keyword: string) => {
      const filter = new DynamicFilter(model as any);
      filter.setFilter(new DynamicFilterSearch(keyword));

      return (model as any)
        .query(db)
        .onBuild((builder) => filter.buildQuery()(builder))
        .toKnexQuery()
        .toSQL();
    };

    it('searches contact names and line descriptions', () => {
      const { sql, bindings } = search(' darby ');

      expect(sql).toContain(
        `${contactColumn} in (select \`contacts\`.\`id\` from \`contacts\``,
      );
      expect(sql).toContain('`items_entries`.`description` like ?');
      expect(sql).not.toContain(' join ');
      expect(bindings).toContain('%darby%');
    });

    it('does not compare text keywords to the amount', () => {
      expect(search('darby').sql).not.toContain(amountColumn);
    });

    it.each(['1250.5', '1,250.5', '$1,250.5'])(
      'searches the amount by %s',
      (keyword) => {
        const { sql, bindings } = search(keyword);

        expect(sql).toContain(`${amountColumn} = ?`);
        expect(bindings).toContain('1250.5');
      },
    );

    it('does not restrict the results by a blank keyword', () => {
      expect(search('  ').sql).not.toContain('where');
    });
  });
});
