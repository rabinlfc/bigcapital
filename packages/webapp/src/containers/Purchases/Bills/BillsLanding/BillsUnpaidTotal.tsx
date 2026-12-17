import { Position, Tooltip } from '@blueprintjs/core';
import styled from 'styled-components';
import { Can } from '@/components';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { useDashboardPayablesQuery } from '@/hooks/query/dashboard/queries';
import { formattedAmount } from '@/utils';

/**
 * Total due on all open bills (in base currency), shown in the bills actions
 * bar. Hover shows the overdue / not-yet-due split.
 */
function BillsUnpaidTotalContent() {
  const { data } = useDashboardPayablesQuery({ refetchOnMount: 'always' });

  if (!data) return null;

  const format = (amount: number) => formattedAmount(amount, data.currencyCode);

  return (
    <Tooltip
      position={Position.BOTTOM}
      content={
        <TooltipGrid>
          <span>Overdue</span>
          <strong>{format(data.overdue)}</strong>
          <span>Not yet due</span>
          <strong>{format(data.notYetDue)}</strong>
        </TooltipGrid>
      }
    >
      <Root>
        <Label>Unpaid</Label>
        <Amount>{format(data.total)}</Amount>
      </Root>
    </Tooltip>
  );
}

export function BillsUnpaidTotal() {
  return (
    <Can I={ReportsAction.READ_AP_AGING_SUMMARY} a={AbilitySubject.Report}>
      <BillsUnpaidTotalContent />
    </Can>
  );
}

const Root = styled.div`
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 0 10px;
  white-space: nowrap;
  cursor: default;
`;

const Label = styled.span`
  font-size: 12px;
  letter-spacing: 0.01em;
  color: var(--color-label-secondary);
`;

const Amount = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--color-label);
  font-variant-numeric: tabular-nums;
`;

const TooltipGrid = styled.div`
  display: grid;
  grid-template-columns: auto auto;
  column-gap: 16px;
  row-gap: 2px;
  font-variant-numeric: tabular-nums;

  strong {
    text-align: right;
  }
`;
