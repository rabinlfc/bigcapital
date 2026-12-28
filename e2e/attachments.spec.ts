import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const KEY = 'org/2f0c7e1a-attachment';
const content = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0xfe, 0x80]);

/** Stub the storage-backed endpoints, since E2E runs have no S3 service. */
async function uploadAttachment(page: Page, download: { status: number }) {
  await page.route('**/api/attachments', (route) =>
    route.fulfill({
      json: { data: { id: 1, key: KEY, origin_name: 'receipt.pdf' } },
    }),
  );
  await page.route(`**/api/attachments/${encodeURIComponent(KEY)}`, (route) =>
    route.fulfill({
      status: download.status,
      contentType: 'application/pdf',
      body: content,
    }),
  );
  await page.goto('/expenses/new');
  // The collapsed sidebar expands over the button while the pointer is on it.
  await page.mouse.move(640, 300);
  await page.getByRole('button', { name: 'Upload attachments' }).click();
  await page.locator('.bp6-popover input[type="file"]').setInputFiles({
    name: 'receipt.pdf',
    mimeType: 'application/pdf',
    buffer: content,
  });
}

test.describe('attachments', () => {
  test('downloads the attachment through the API', async ({ page }) => {
    await uploadAttachment(page, { status: 200 });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'View', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('receipt.pdf');
    expect(readFileSync(await download.path())).toEqual(content);
  });

  test('can be retried when the download fails', async ({ page }) => {
    await uploadAttachment(page, { status: 500 });

    const view = page.getByRole('button', { name: 'View', exact: true });
    await view.click();
    await expect(page.locator('.bp6-toast')).toBeVisible();
    await expect(view).toBeEnabled();
  });
});
