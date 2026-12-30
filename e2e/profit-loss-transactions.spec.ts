import { expect, test } from '@playwright/test';
import {
  createExpenseViaApi,
  createItemViaApi,
  createOpenedBillViaApi,
  createVendorViaApi,
  readApiAuth,
} from './_api';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const run = Date.now();
const vendorName = `Drill vendor ${run}`;
const billNumber = `DB-${run}`;

/** Record a bill and an expense that end up in the profit and loss sheet. */
test.beforeAll(async () => {
  const auth = readApiAuth();
  const item = await createItemViaApi(apiBase, auth, {
    name: `Drill service ${run}`,
    type: 'service',
    sellPrice: 100,
    costPrice: 100,
  });
  const vendor = await createVendorViaApi(apiBase, auth, {
    displayName: vendorName,
  });
  await createOpenedBillViaApi(apiBase, auth, {
    vendorId: vendor.id,
    itemId: item.id,
    rate: 123.45,
    billNumber,
  });
  await createExpenseViaApi(apiBase, auth, {
    referenceNo: `DE-${run}`,
    amount: 67.89,
  });
});

/** Reads the digits of an amount, whatever its currency and format. */
const digits = (amount: string) => amount.replace(/[^\d.]/g, '');

test('opens the transactions behind the amounts in a new tab', async ({
  page,
  context,
}) => {
  await page.goto('/financial-reports/profit-loss-sheet');
  const links = page.locator(
    'a[href*="/financial-reports/account-transactions"]',
  );
  await expect(links.first()).toBeVisible({ timeout: 60_000 });

  // Every linked amount equals the total of its transactions.
  let isBillFound = false;
  for (const link of await links.filter({ visible: true }).all()) {
    const amount = await link.innerText();
    const opened = context.waitForEvent('page');
    await link.click();
    const tab = await opened;
    const total = tab.getByTestId(
      'account-transactions-cell--TOTAL--total--amount',
    );
    await expect(total).toBeVisible({ timeout: 60_000 });
    expect(digits(await total.innerText())).toBe(digits(amount));

    const bill = tab.getByRole('button', { name: billNumber });
    if (await bill.isVisible()) {
      isBillFound = true;
      await expect(tab.getByText(vendorName).first()).toBeVisible();
      await bill.click();
      await expect(tab.locator('.bp6-drawer')).toContainText(billNumber);
    }
    await tab.close();
  }
  expect(isBillFound).toBe(true);
  // The report stays in place.
  await expect(page).toHaveURL(/profit-loss-sheet/);

  // The totals of the sections have no account of their own.
  await expect(
    page.locator('[data-testId^="profit-loss-row--TOTAL--NET_INCOME"] a'),
  ).toHaveCount(0);
});
