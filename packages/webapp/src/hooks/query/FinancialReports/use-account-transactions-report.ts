import { fetchAccountTransactionsReport } from '@bigcapital/sdk-ts';
import { useQuery } from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';
import { financialReportsKeys } from './query-keys';
import type { AccountTransactionsReportQuery } from '@bigcapital/sdk-ts';
import { useAppIntlContext } from '@/components/AppIntlProvider';

/**
 * Retrieves the transactions that make up the amount of an account.
 */
export function useAccountTransactionsReport(
  query: AccountTransactionsReportQuery,
) {
  const { currentLocale: locale } = useAppIntlContext();
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true, locale });

  return useQuery({
    queryKey: [...financialReportsKeys.accountTransactions(query), locale],
    queryFn: () => fetchAccountTransactionsReport(fetcher, query),
  });
}
