import { expect, test, type Page } from '@playwright/test';
import {
  createItemViaApi,
  createOpenedBillViaApi,
  createVendorViaApi,
  readApiAuth,
} from './_api';
import { selectEntryItem } from './_invoices';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const vendorName = `E2E bills vendor ${Date.now()}`;
const otherVendorName = `E2E other vendor ${Date.now()}`;
const itemName = `E2E bills service ${Date.now()}`;
const billNumber = `INV-${Date.now()}`;

/** Totals that the stubbed server reads from each document. */
const totals: Record<string, number | null> = {
  'invoice.pdf': 100,
  'larger-invoice.pdf': 200,
  'packing-slip.pdf': null,
};

/** Record one bill of $100 to compare new bills with. */
test.beforeAll(async () => {
  const auth = readApiAuth();
  const vendor = await createVendorViaApi(apiBase, auth, {
    displayName: vendorName,
  });
  await createVendorViaApi(apiBase, auth, { displayName: otherVendorName });
  const item = await createItemViaApi(apiBase, auth, {
    name: itemName,
    type: 'service',
    costPrice: 100,
  });
  await createOpenedBillViaApi(apiBase, auth, {
    vendorId: vendor.id,
    itemId: item.id,
    rate: 100,
    billNumber,
    date: '2026-01-15',
    referenceNo: 'PO-88',
  });
});

/** Stub the storage-backed endpoints, since E2E runs have no S3 service. */
async function stubDocuments(page: Page) {
  const documents = Object.keys(totals).map((name, index) => ({
    id: index + 1,
    key: `org/${name}`,
    origin_name: name,
    mime_type: 'application/pdf',
    size: 1000,
    created_at: '2026-01-15T12:00:00Z',
    model_refs: [],
  }));
  await page.route('**/api/attachments?*', (route) =>
    route.fulfill({ json: { documents, total: documents.length } }),
  );
  await page.route('**/api/attachments/*/total', (route) => {
    const [, name] = /org%2F(.+)\/total$/.exec(route.request().url())!;
    const amount = totals[name];
    return route.fulfill({
      json: { amount, label: amount === null ? null : 'Invoice Total' },
    });
  });
}

/** Open an empty bill of the vendor. */
async function openNewBill(page: Page) {
  await page.goto('/bills/new');
  await page.getByTestId('bill-vendor-select').click();
  await page.getByRole('menuitem', { name: vendorName }).first().click();
  // The collapsed sidebar expands over the form while the pointer is on it.
  await page.mouse.move(640, 300);
}

test('warns about a recorded bill and asks before saving another', async ({
  page,
}) => {
  await openNewBill(page);
  const warning = page.getByTestId('duplicate-bills');
  await expect(warning).toBeHidden();

  // The number is recognized however it is typed.
  const number = page.locator('input[name="billNumber"]');
  await number.fill(billNumber.replace('-', ' ').toLowerCase());
  await expect(warning).toContainText('100.00');
  await expect(warning).toContainText('same Bill Number');
  await warning.getByRole('button', { name: billNumber }).click();
  await expect(page.getByText(`Bill details (${billNumber})`)).toBeVisible();
  await page.keyboard.press('Escape');

  await selectEntryItem(page, itemName);
  await page.getByRole('button', { name: 'Save & Open' }).click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText(billNumber);
  await question.getByRole('button', { name: 'Review bill' }).click();
  await expect(question).toBeHidden();
  await expect(page).toHaveURL(/\/bills\/new$/);

  await page.getByRole('button', { name: 'Save & Open' }).click();
  await question.getByRole('button', { name: 'Save anyway' }).click();
  await expect(page).toHaveURL(/\/bills$/);
});

test('refuses a taken bill number for the same vendor only', async ({
  page,
}) => {
  await openNewBill(page);
  await page.locator('input[name="billNumber"]').fill(billNumber);
  await selectEntryItem(page, itemName);
  await page.getByRole('button', { name: 'Save & Open' }).click();
  await expect(
    page.getByText('This vendor already has a bill with this number'),
  ).toBeVisible();

  await page.getByTestId('bill-vendor-select').click();
  await page.getByPlaceholder('Filter...').fill(otherVendorName);
  await page.getByRole('menuitem', { name: otherVendorName }).first().click();
  await expect(page.getByTestId('duplicate-bills')).toBeHidden();
  await page.getByRole('button', { name: 'Save & Open' }).click();
  await expect(page).toHaveURL(/\/bills$/);
});

test('attaches documents and compares their totals with the bill', async ({
  page,
}) => {
  await stubDocuments(page);
  await openNewBill(page);
  await selectEntryItem(page, itemName);

  await page.getByRole('button', { name: 'Upload attachments' }).click();
  const choose = page.getByRole('button', { name: 'Choose from Documents' });
  await choose.click();
  const dialog = page.getByRole('dialog', { name: 'Choose from Documents' });
  for (const name of Object.keys(totals)) {
    await dialog.getByText(name, { exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Attach 3 documents' }).click();
  await choose.click();
  await expect(dialog.getByText('Already attached')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.keyboard.press('Escape');

  const statuses = page.getByTestId('attachment-totals').getByRole('status');
  const invoice = statuses.filter({ hasText: /^invoice\.pdf/ });
  const larger = statuses.filter({ hasText: /^larger-invoice\.pdf/ });
  await expect(statuses.filter({ hasText: 'packing-slip.pdf' })).toContainText(
    'No total could be read',
  );
  await expect(invoice).toContainText(/matches the bill total of \S*100\.00/);
  await expect(invoice).toHaveClass(/intent-success/);
  await expect(larger).toContainText(/Difference: \S*100\.00/);
  await expect(larger).toHaveClass(/intent-warning/);

  // Compare with the bill as it is being edited.
  const quantity = page.getByRole('spinbutton').first();
  await quantity.fill('2');
  await quantity.blur();
  await expect(invoice).toHaveClass(/intent-warning/);
  await expect(larger).toHaveClass(/intent-success/);
});
