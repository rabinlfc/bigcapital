import intl from 'react-intl-universal';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { getAccountTransactionsPath } from '../AccountTransactionsReport/utils';
import { useProfitLossSheetContext } from './ProfitLossProvider';
import type { StatementColumn } from '../statementColumns';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { useAbilityContext } from '@/hooks';

interface AccountAmountCellProps {
  row: { original: { id: string | number } };
  column: Pick<StatementColumn, 'dateRange'>;
  value?: string;
}

/** Determines whether the formatted amount is other than zero. */
const isNonZeroAmount = (value?: string): value is string =>
  !!value && /[1-9]/.test(value);

/**
 * Amount of an account, linked to the transactions that add up to it. It opens
 * in a new tab to keep the report in place.
 */
export function AccountAmountCell({
  row: { original },
  column: { dateRange },
  value,
}: AccountAmountCellProps) {
  const ability = useAbilityContext();
  const { profitLossSheet } = useProfitLossSheetContext();

  // The sections, e.g. income, have names for ids instead.
  const accountId = Number(original.id);
  const canView = ability.can(
    ReportsAction.READ_GENERAL_LEDGET,
    AbilitySubject.Report,
  );
  if (!dateRange || !accountId || !canView || !isNonZeroAmount(value)) {
    return <>{value}</>;
  }
  const { basis, branchesIds } = profitLossSheet?.query ?? {};

  return (
    <AmountLink
      to={getAccountTransactionsPath({
        ...dateRange,
        accountId,
        basis,
        branchesIds,
      })}
      target="_blank"
      rel="noopener"
      title={intl.get('report.account_transactions.view')}
    >
      {value}
    </AmountLink>
  );
}

const AmountLink = styled(Link)`
  color: var(--color-primary);

  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`;
