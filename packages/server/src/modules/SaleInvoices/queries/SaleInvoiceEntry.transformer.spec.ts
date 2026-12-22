import { SaleInvoiceEntryTransformer } from './SaleInvoiceEntry.transformer';

describe('SaleInvoiceEntryTransformer', () => {
  it('exposes only the name of the entry sell account', () => {
    const transformer = new SaleInvoiceEntryTransformer();
    transformer.setContext({ currencyCode: 'USD' });

    const result = transformer.work({
      quantity: 1,
      rate: 10,
      total: 10,
      item: null,
      sellAccount: { name: 'Sales' },
    });
    expect(result.accountName).toBe('Sales');
    expect(result).not.toHaveProperty('sellAccount');
  });
});
