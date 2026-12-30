import type { ApiFetcher } from "../fetch-utils";
import { withNestedQuery } from "../fetch-utils";
import type { paths } from "../schema";
import type { OpForPath, OpQueryParams, OpResponseBody } from "../utils";

export const ACCOUNT_TRANSACTIONS_REPORT_ROUTE =
  "/api/reports/account-transactions" as const satisfies keyof paths;

type Op = OpForPath<typeof ACCOUNT_TRANSACTIONS_REPORT_ROUTE, "get">;

export type AccountTransactionsReportQuery = OpQueryParams<Op>;
export type AccountTransactionsReportResponse = OpResponseBody<Op>;

/** Retrieves the transactions that make up the amount of an account. */
export async function fetchAccountTransactionsReport(
  fetcher: ApiFetcher,
  query: AccountTransactionsReportQuery,
): Promise<AccountTransactionsReportResponse> {
  const get = fetcher
    .path(ACCOUNT_TRANSACTIONS_REPORT_ROUTE)
    .method("get")
    .create();
  const { payload, init } = withNestedQuery(query);
  const { data } = await get(payload, init);
  return data;
}
