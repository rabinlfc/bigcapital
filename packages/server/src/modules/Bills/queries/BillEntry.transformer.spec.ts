import { BillEntryTransformer } from './BillEntry.transformer';

const transform = (entry: object) => {
  const transformer = new BillEntryTransformer();
  transformer.setContext({ currencyCode: 'USD' });
  return transformer.work({ quantity: 1, rate: 10, total: 10, ...entry });
};

describe('BillEntryTransformer', () => {
  it('uses the entry cost account when the entry has no item', () => {
    const result = transform({ item: null, costAccount: { name: 'Software' } });

    expect(result.accountName).toBe('Software');
    expect(result).not.toHaveProperty('costAccount');
  });

  it('falls back to the item cost account', () => {
    const result = transform({
      costAccount: null,
      item: { name: 'Hosting', type: 'service', costAccount: { name: 'IT' } },
    });
    expect(result.accountName).toBe('IT');
    expect(result.item).toEqual({ name: 'Hosting', type: 'service' });
  });

  it('uses the inventory account for inventory items', () => {
    const result = transform({
      costAccount: { name: 'COGS' },
      item: { type: 'inventory', inventoryAccount: { name: 'Inventory' } },
    });
    expect(result.accountName).toBe('Inventory');
  });
});
