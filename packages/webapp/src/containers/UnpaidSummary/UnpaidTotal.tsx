import { Position, Tooltip } from '@blueprintjs/core';
import styled from 'styled-components';
import type { DashboardBalanceSummaryResponse } from '@bigcapital/sdk-ts';
import { formattedAmount } from '@/utils';

interface UnpaidTotalProps {
  data: DashboardBalanceSummaryResponse | undefined;
}

/**
 * Total due (in base currency) shown in the actions bar of the bills and
 * invoices. Hover shows the overdue / not-yet-due split.
 */
export function UnpaidTotal({ data }: UnpaidTotalProps) {
  if (!data) return null;

  const format = (amount: number) => formattedAmount(amount, data.currencyCode);

  return (
    <Tooltip
      className="unpaid-total"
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
