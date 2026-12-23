import { expect, test } from "@playwright/test";

test("selects a card's date range from the presets", async ({
  page,
}) => {
  // Global setup creates the organization with a June fiscal year start.
  await page.addInitScript(() => {
    const now = new Date(2026, 5, 15, 12).getTime();
    window.Date = new Proxy(Date, {
      construct(target, args) {
        return Reflect.construct(target, args.length ? args : [now]);
      },
      get(target, property, receiver) {
        return property === "now"
          ? () => now
          : Reflect.get(target, property, receiver);
      },
    });
  });

  await page.route("**/api/organization/current", async (route) => {
    const response = await route.fetch();
    const organization = await response.json();
    await route.fulfill({
      response,
      json: {
        ...organization,
        metadata: { ...organization.metadata, date_format: "MM/DD/YYYY" },
      },
    });
  });

  await page.goto("/");
  const dashboard = page.getByRole("main", { name: "Accounting dashboard" });
  const rangeButton = (card: string) =>
    dashboard.getByRole("button", { name: `${card}, Date Range:` });
  const dateRangeButton = rangeButton("Net Profit or Loss");
  await expect(dateRangeButton).toHaveText("Fiscal year");
  const picker = page.getByRole("dialog", { name: "Date range picker" });
  const shortcuts = picker.getByRole("menu", { name: "Date picker shortcuts" });

  await dateRangeButton.click();
  await expect(shortcuts.getByRole("menuitem")).toHaveText([
    "Today",
    "Yesterday",
    "Fiscal year",
    "Previous Fiscal year",
    "Past week",
    "Past month",
    "Past 3 months",
    "Past 6 months",
    "Past year",
    "Past 2 years",
  ]);

  await shortcuts.getByRole("menuitem", { name: "Past week" }).click();
  await expect(dateRangeButton).toHaveText("Past week");
  await dateRangeButton.click();
  await shortcuts
    .getByRole("menuitem", { name: "Fiscal year", exact: true })
    .click();
  await expect(picker).toBeHidden();
  await expect(dateRangeButton).toHaveAttribute(
    "title",
    "06/01/2026 – 05/31/2027",
  );

  await dateRangeButton.click();
  await shortcuts
    .getByRole("menuitem", { name: "Previous Fiscal year" })
    .click();
  await expect(picker).toBeHidden();
  await expect(dateRangeButton).toHaveAttribute(
    "title",
    "06/01/2025 – 05/31/2026",
  );

  // The other cards keep their own range.
  await expect(dateRangeButton).toHaveText("Previous Fiscal year");
  await expect(rangeButton("Income and Expenses")).toHaveText("Fiscal year");
  await expect(rangeButton("Cash In and Cash Out")).toHaveText("Fiscal year");
});
