import { expect, test, type Page } from '@playwright/test';
import {
  createCustomerViaApi,
  createDeliveredInvoiceViaApi,
  createItemViaApi,
  createOpenedBillViaApi,
  createVendorViaApi,
  readApiAuth,
} from './_api';

const apiBase = process.env.PLAYWRIGHT_TEST_API_URL || 'http://localhost:3000';
const run = Date.now();
const vendorName = `Attach vendor ${run}`;
const customerName = `Attach customer ${run}`;
const billNumber = `AB-${run}`;

/** Record the bill and invoice that the documents get attached to. */
test.beforeAll(async () => {
  const auth = readApiAuth();
  const item = await createItemViaApi(apiBase, auth, {
    name: `Attach service ${run}`,
    type: 'service',
    sellPrice: 100,
    costPrice: 100,
  });
  const vendor = await createVendorViaApi(apiBase, auth, {
    displayName: vendorName,
  });
  const customer = await createCustomerViaApi(apiBase, auth, {
    displayName: customerName,
  });
  await createOpenedBillViaApi(apiBase, auth, {
    vendorId: vendor.id,
    itemId: item.id,
    rate: 100,
    billNumber,
  });
  await createDeliveredInvoiceViaApi(apiBase, auth, {
    customerId: customer.id,
    itemId: item.id,
    rate: 100,
  });
});

/** Upload a document, which fails where there is no file storage. */
async function uploadDocument(name: string): Promise<boolean> {
  const auth = readApiAuth();
  const body = new FormData();
  body.append('file', new Blob(['document'], { type: 'text/plain' }), name);
  const res = await fetch(`${apiBase}/api/attachments`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${auth.accessToken}`,
      'organization-id': auth.organizationId,
    },
    body,
  });
  return res.ok;
}

/** Pick the only match of the keyword in the dialog and attach the document. */
async function attachTo(page: Page, keyword: string, contact: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Attach' })).toBeDisabled();
  await dialog.getByRole('searchbox').fill(keyword);
  await expect(dialog.locator('tbody tr')).toHaveCount(1);
  await dialog.getByText(contact).click();
  await dialog.getByRole('button', { name: 'Attach' }).click();
  await expect(page.getByText(/has been attached to/)).toBeVisible();
  await expect(dialog).toBeHidden();
}

test('attaches a document to an existing bill, then to an invoice', async ({
  page,
}) => {
  const name = `scan-${run}.txt`;
  test.skip(!(await uploadDocument(name)), 'There is no file storage');

  await page.goto('/documents');
  const row = page.locator('[role="row"], tr').filter({ hasText: name });
  await page
    .getByRole('button', { name: 'Create or attach' })
    .first()
    .click({ timeout: 30_000 });
  await page.getByRole('menuitem', { name: 'Existing bill' }).click();
  await attachTo(page, billNumber, vendorName);

  // The attached documents are archived.
  await expect(page.getByText(name)).toHaveCount(0);
  await page.getByRole('radio', { name: 'Archived' }).click();
  await expect(page.getByText(name)).toBeVisible();

  await page.getByRole('button', { name: 'Create or attach' }).first().click();
  await expect(
    page.getByRole('menuitem', { name: 'Bill', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('menuitem', { name: 'Existing invoice' }).click();
  await attachTo(page, customerName, customerName);
  await expect(
    page.getByText('Invoice', { exact: true }).first(),
  ).toBeVisible();

  // The bill has the document.
  await page.goto('/bills');
  await page.getByText(billNumber).click({ timeout: 30_000 });
  await expect(
    page.locator('.bp6-drawer').getByText(name, { exact: true }),
  ).toBeVisible();
});
