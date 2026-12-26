import { Ability } from '@casl/ability';
import { DashboardOverviewService } from './DashboardOverview.service';

const createModel = (recordsCount: number, openingCount: number) => {
  const builder = {
    where: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    // The driver returns sums as strings.
    toKnexQuery: jest
      .fn()
      .mockResolvedValue([
        { recordsCount, openingCount: String(openingCount) },
      ]),
  };
  return { builder, proxy: jest.fn(() => ({ query: () => builder })) };
};

const createService = () => {
  const items = createModel(12, 10);
  const vendors = createModel(3, 3);
  const customers = createModel(5, 0);
  const invoices = createModel(40, 25);
  const estimates = createModel(0, 0);
  const bills = createModel(7, 1);
  const service = new DashboardOverviewService(
    items.proxy as any,
    vendors.proxy as any,
    customers.proxy as any,
    invoices.proxy as any,
    estimates.proxy as any,
    bills.proxy as any,
  );
  return { service, items, vendors, invoices };
};

describe('DashboardOverviewService', () => {
  it('counts every resource for a user who can view them all', async () => {
    const { service, items, invoices } = createService();

    const { metrics } = await service.getOverview(
      { fromDate: '2026-01-01' },
      new Ability([{ action: 'manage', subject: 'all' }]),
    );

    expect(metrics).toEqual([
      { key: 'items', total: 12, openingTotal: 10 },
      { key: 'vendors', total: 3, openingTotal: 3 },
      { key: 'customers', total: 5, openingTotal: 0 },
      { key: 'invoices', total: 40, openingTotal: 25 },
      { key: 'estimates', total: 0, openingTotal: 0 },
      { key: 'bills', total: 7, openingTotal: 1 },
    ]);
    // Matches the list pages, which leave out inactive records.
    expect(items.builder.where).toHaveBeenCalledWith('active', true);
    expect(invoices.builder.where).not.toHaveBeenCalled();
  });

  it('neither returns nor queries what the user cannot view', async () => {
    const { service, items, vendors } = createService();

    const { metrics } = await service.getOverview(
      { fromDate: '2026-01-01' },
      new Ability([
        { action: 'View', subject: 'SaleInvoice' },
        { action: 'Create', subject: 'Item' },
      ]),
    );

    expect(metrics.map(({ key }) => key)).toEqual(['invoices']);
    expect(items.proxy).not.toHaveBeenCalled();
    expect(vendors.proxy).not.toHaveBeenCalled();
  });
});
