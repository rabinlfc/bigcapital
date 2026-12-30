import { Button, NonIdealState } from '@blueprintjs/core';
import intl from 'react-intl-universal';
import { useLocation } from 'react-router-dom';
import styled from 'styled-components';
import { FinancialLoadingBar } from '../FinancialLoadingBar';
import {
  FinancialReportBody,
  FinancialReportPage,
} from '../FinancialReportPage';
import { AccountTransactionsReportTable } from './AccountTransactionsReportTable';
import { parseAccountTransactionsQuery } from './utils';
import type {
  AccountTransactionsReportQuery,
  AccountTransactionsReportResponse,
} from '@bigcapital/sdk-ts';
import {
  DashboardPageContent,
  FinancialSheet,
  FinancialSheetSkeleton,
  FinancialStatement,
} from '@/components';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { useAbilityContext } from '@/hooks';
import { useAccountTransactionsReport } from '@/hooks/query/FinancialReports/use-account-transactions-report';

/**
 * Page that lists the transactions behind an amount of the profit and loss
 * sheet, which links to it.
 */
export function AccountTransactionsReport() {
  const ability = useAbilityContext();
  const { search } = useLocation();
  const query = parseAccountTransactionsQuery(search);
  const canView = ability.can(
    ReportsAction.READ_GENERAL_LEDGET,
    AbilitySubject.Report,
  );

  if (!canView || !query) {
    return (
      <DashboardPageContent>
        <NonIdealState
          title={intl.get(
            canView
              ? 'report.account_transactions.no_account'
              : 'report.account_transactions.no_access',
          )}
        />
      </DashboardPageContent>
    );
  }
  return <AccountTransactionsReportContent query={query} />;
}

/**
 * Describes the dates of the transactions.
 */
const getDateText = ({
  formattedFromDate: fromDate,
  formattedToDate: toDate,
}: AccountTransactionsReportResponse['meta']): string =>
  fromDate && toDate
    ? intl.get('report.account_transactions.date_range', { fromDate, toDate })
    : [fromDate, toDate].filter(Boolean).join('');

interface AccountTransactionsReportContentProps {
  query: AccountTransactionsReportQuery;
}

/**
 * Loads and shows the transactions of the account.
 */
function AccountTransactionsReportContent({
  query,
}: AccountTransactionsReportContentProps) {
  const { data, isPending, isFetching, isError, refetch } =
    useAccountTransactionsReport(query);

  return (
    <FinancialReportPage name="account-transactions">
      <DashboardPageContent>
        <FinancialStatement>
          {isFetching && <FinancialLoadingBar />}
          <FinancialReportBody>
            {isPending ? (
              <FinancialSheetSkeleton fullWidth />
            ) : isError ? (
              <NonIdealState
                title={intl.get('report.account_transactions.load_error')}
                action={
                  <Button
                    onClick={() => refetch()}
                    text={intl.get('report.retry')}
                  />
                }
              />
            ) : (
              <TransactionsSheet
                companyName={data.meta.organizationName}
                sheetType={intl.get('report.account_transactions.heading', {
                  account: data.account.name,
                })}
                dateText={getDateText(data.meta)}
                basis={data.meta.basis}
                fullWidth
              >
                <AccountTransactionsReportTable report={data} />
              </TransactionsSheet>
            )}
          </FinancialReportBody>
        </FinancialStatement>
      </DashboardPageContent>
    </FinancialReportPage>
  );
}

const TransactionsSheet = styled(FinancialSheet)`
  min-width: 0;
`;
