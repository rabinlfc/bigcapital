import { expect, test } from "@playwright/test";

const account = (overrides: Record<string, unknown>) => ({
  account_type: "bank",
  active: true,
  code: "",
  currency_code: "USD",
  amount: 100,
  bank_balance: null,
  plaid_account_id: null,
  is_reconciliation_supported: true,
  uncategorized_transactions_count: 0,
  unreconciled_transactions_count: 0,
  ...overrides,
});

test("shows every bank, credit card and trade account with its reconciliation state", async ({
  page,
}) => {
  await page.route("**/api/banking/accounts", (route) =>
    route.fulfill({
      json: [
        account({
          id: 9001,
          name: "Metro Trading",
          unreconciled_transactions_count: 4,
        }),
        account({
          id: 9002,
          name: "Venture X Business",
          account_type: "credit-card",
          plaid_account_id: "card",
          bank_balance: 125.5,
          uncategorized_transactions_count: 1,
        }),
        account({
          id: 9003,
          name: "Operating Checking",
          plaid_account_id: "checking",
          bank_balance: 100,
          uncategorized_transactions_count: 3,
        }),
        account({ id: 9004, name: "Petty Cash", account_type: "cash" }),
      ],
    })
  );
  await page.goto("/");
  const dashboard = page.getByRole("main", { name: "Accounting dashboard" });
  const card = (name: string) =>
    dashboard.getByRole("region", { name, exact: true });

  // Equal balances win over leftover feed lines.
  await expect(card("Operating Checking").getByText("Balanced")).toBeVisible();

  const credit = card("Venture X Business");
  await expect(credit.getByText("$125.50", { exact: true })).toBeVisible();
  await expect(credit.getByText("$25.50", { exact: true })).toBeVisible();
  await expect(
    credit.getByRole("link", { name: "1 transaction to reconcile" })
  ).toHaveAttribute(
    "href",
    "/bank-accounts/9002/transactions?filter=uncategorized"
  );

  await expect(
    card("Metro Trading").getByRole("link", {
      name: "4 transactions to reconcile",
    })
  ).toHaveAttribute("href", "/reconcile?accountId=9001");

  await expect(card("Petty Cash")).toHaveCount(0);
  await expect(dashboard.getByRole("heading", { level: 2 }).first()).toHaveText(
    "Operating Checking"
  );
});
