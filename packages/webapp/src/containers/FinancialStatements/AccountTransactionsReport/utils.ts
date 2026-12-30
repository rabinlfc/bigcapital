import type { AccountTransactionsReportQuery } from '@bigcapital/sdk-ts';

const REPORT_PATH = '/financial-reports/account-transactions';

type ReportBasis = AccountTransactionsReportQuery['basis'];

/**
 * Path of the page that lists the transactions of the given query.
 */
export const getAccountTransactionsPath = ({
  accountId,
  fromDate,
  toDate,
  basis,
  branchesIds,
}: AccountTransactionsReportQuery): string => {
  const params = new URLSearchParams({ accountId: String(accountId) });

  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  if (basis) params.set('basis', basis);
  if (branchesIds?.length) params.set('branchesIds', branchesIds.join(','));

  return `${REPORT_PATH}?${params}`;
};

/**
 * Reads the query from the page's url, null if it has no account.
 */
export const parseAccountTransactionsQuery = (
  search: string,
): AccountTransactionsReportQuery | null => {
  const params = new URLSearchParams(search);
  const accountId = Number(params.get('accountId'));
  const branchesIds = params.get('branchesIds');

  if (!Number.isInteger(accountId) || accountId <= 0) return null;

  return {
    accountId,
    fromDate: params.get('fromDate') || undefined,
    toDate: params.get('toDate') || undefined,
    basis: (params.get('basis') as ReportBasis) || undefined,
    ...(branchesIds && { branchesIds: branchesIds.split(',').map(Number) }),
  };
};
