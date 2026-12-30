import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  createCustomerViaApi,
  createDeliveredInvoiceViaApi,
  createItemViaApi,
  createOpenedBillViaApi,
  createVendorCreditViaApi,
  createVendorViaApi,
  readApiAuth,
} from './_api';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const run = Date.now();
const names = [`Filters A ${run}`, `Filters B ${run}`];

/** Record a bill, an invoice and a vendor credit for two vendors and customers. */
test.beforeAll(async () => {
  const auth = readApiAuth();
  const item = await createItemViaApi(apiBase, auth, {
    name: `Filters service ${run}`,
    type: 'service',
    sellPrice: 100,
    costPrice: 100,
  });
  for (const [index, displayName] of names.entries()) {
    const rate = 100 + index;
    const vendor = await createVendorViaApi(apiBase, auth, { displayName });
    const customer = await createCustomerViaApi(apiBase, auth, { displayName });
    const line = { itemId: item.id, rate };
    await createOpenedBillViaApi(apiBase, auth, {
      ...line,
      vendorId: vendor.id,
      billNumber: `FB-${run}-${index}`,
    });
    await createDeliveredInvoiceViaApi(apiBase, auth, {
      ...line,
      customerId: customer.id,
    });
    await createVendorCreditViaApi(apiBase, auth, {
      ...line,
      vendorId: vendor.id,
      vendorCreditNumber: `FVC-${run}-${index}`,
    });
  }
});

/** The highlighted filters above the table. */
const appliedFilters = (page: Page): Locator =>
  page.getByRole('group', { name: 'Applied filters' });

/** Leave the list through the sidebar and return with the back button. */
async function leaveAndGoBack(page: Page, path: string) {
  await page.locator('.sidebar__menu').getByText('Documents').click();
  await expect(page).toHaveURL(/\/documents$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
}

/** Sort the table by the given column. */
const sortBy = (page: Page, column: RegExp) =>
  page.locator('.dashboard__datatable').getByText(column).first().click();

const lists = [
  {
    path: '/bills',
    endpoint: '/api/bills',
    row: 'bill-row',
    record: 'Vendor',
    recordColumn: /^Vendor Name$/i,
    search: names[1],
    hasStatusPills: true,
  },
  {
    path: '/invoices',
    endpoint: '/api/sale-invoices',
    row: 'invoice-row',
    record: 'Customer',
    recordColumn: /^Customer Name$/i,
    search: names[1],
    hasStatusPills: true,
  },
  {
    path: '/vendor-credits',
    endpoint: '/api/vendor-credits',
    row: 'vendor-credit-row',
    record: 'Vendor',
    recordColumn: /^Vendor Name$/i,
    // Vendor credits can't be searched by the vendor.
    search: `FVC-${run}-1`,
    hasStatusPills: false,
  },
];

for (const list of lists) {
  /** The list has to come back as it was left, and tell what it's filtered by. */
  test(`${list.path} keeps and highlights its filters until cleared`, async ({
    page,
  }) => {
    await page.goto(list.path);
    const rows = page.getByTestId(list.row);
    const applied = appliedFilters(page);
    await expect(rows.first()).toBeVisible({ timeout: 30_000 });
    await expect(applied).toBeHidden();

    await page.getByRole('searchbox').fill(list.search);
    await expect(rows).toHaveCount(1);
    await sortBy(page, list.recordColumn);

    if (list.hasStatusPills) {
      const pills = page.getByRole('group', { name: 'Status', exact: true });
      await pills.getByRole('button', { name: 'Overdue' }).click();
      await pills.getByRole('button', { name: 'Unpaid' }).click();
      await page.locator('.dashboard__quick-filter').click();
      await page
        .getByRole('group', { name: list.record, exact: true })
        .getByRole('button')
        .click();
      await page.getByPlaceholder('Search').last().fill(names[1]);
      await page.getByRole('option', { name: names[1] }).click();
      await page.keyboard.press('Escape');
    }
    const chips = applied.locator('[data-testid^="applied-filter-"]');
    const expected = [
      ...(list.hasStatusPills
        ? [/Status is Unpaid/i, new RegExp(`${list.record} ${names[1]}`)]
        : []),
      new RegExp(`Search: ${list.search}`),
      new RegExp(`Sorted by ${list.record}.*, (de|a)scending`),
    ];
    await expect(chips).toHaveText(expected);
    await expect(rows).toHaveCount(1);

    // Another page, a record's details and a reload all keep them.
    await leaveAndGoBack(page, list.path);
    await expect(chips).toHaveText(expected);
    await rows.first().click();
    await expect(page.locator('.bp6-drawer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(chips).toHaveText(expected);

    const request = page.waitForRequest((request) =>
      request.url().includes(`${list.endpoint}?`),
    );
    await page.reload();
    const url = decodeURIComponent((await request).url());
    expect(url.replaceAll('+', ' ')).toContain(list.search);
    expect(url).toMatch(/sort_?[bB]y=(vendor|customer)/);
    await expect(chips).toHaveText(expected);
    await expect(rows).toHaveCount(1);

    // One of them can be removed, or all at once.
    await applied
      .getByRole('button', { name: /^Remove filter: Search/ })
      .click();
    await expect(chips).toHaveCount(expected.length - 1);
    await expect(page.getByRole('searchbox')).toHaveValue('');
    await applied.getByRole('button', { name: 'Clear all' }).click();
    await expect(applied).toBeHidden();
    await expect(rows.filter({ hasText: /./ }).nth(1)).toBeVisible();
    await leaveAndGoBack(page, list.path);
    await expect(rows.first()).toBeVisible();
    await expect(applied).toBeHidden();
  });
}

/** Filters hold record ids, so they must not follow the user elsewhere. */
test('does not apply the filters of another organization', async ({
  page,
}) => {
  await page.goto('/bills');
  await expect(page.getByTestId('bill-row').first()).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole('searchbox').fill(names[0]);
  await expect(appliedFilters(page)).toBeVisible();

  const search = await page.evaluate(() => {
    const key = 'persist:bigcapital:bills';
    const state = JSON.parse(localStorage.getItem(key)!);
    const { query } = JSON.parse(state.tableState);
    state.tableState = JSON.stringify({ owner: 'other-organization:1', query });
    localStorage.setItem(key, JSON.stringify(state));
    return query.searchKeyword;
  });
  expect(search).toBe(names[0]);
  await page.reload();
  await expect(page.getByTestId('bill-row').first()).toBeVisible();
  await expect(appliedFilters(page)).toBeHidden();
});
