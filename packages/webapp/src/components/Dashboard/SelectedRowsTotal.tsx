import { NavbarDivider } from '@blueprintjs/core';
import React, { useRef } from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import type { CurrencyAmount } from '@/utils/sumAmountsByCurrency';
import { formattedAmount } from '@/utils';
import { sumAmountsByCurrency } from '@/utils/sumAmountsByCurrency';

interface SelectedAmountsTotalProps {
  amounts: CurrencyAmount[];
  label?: string;
}

/**
 * Total of the given amounts, with a separate total for each currency.
 */
export function SelectedAmountsTotal({
  amounts,
  label = intl.get('total'),
}: SelectedAmountsTotalProps) {
  if (amounts.length === 0) return null;

  return (
    <>
      <NavbarDivider />
      <Root data-testid="selected-rows-total" aria-live="polite">
        <Label>{label}</Label>
        {sumAmountsByCurrency(amounts).map(({ amount, currencyCode }) => (
          <Amount key={currencyCode}>
            {formattedAmount(amount, currencyCode)}
          </Amount>
        ))}
      </Root>
    </>
  );
}

interface SelectedRowsTotalProps<TRow> {
  selectedIds: readonly number[];
  /** Rows of the current page. */
  rows: readonly TRow[] | undefined;
  getAmount: (row: TRow) => number | string | null | undefined;
  /** Used for the rows that have no currency of their own. */
  currencyCode?: string;
  label?: string;
}

/**
 * Total of the selected table rows, shown beside the bulk actions. Render it
 * only while rows are selected, so it starts fresh with every selection.
 */
export function SelectedRowsTotal<
  TRow extends { id: number; currencyCode?: string | null },
>({
  selectedIds,
  rows,
  getAmount,
  currencyCode = '',
  label,
}: SelectedRowsTotalProps<TRow>) {
  // The selection is kept across pages and filters while `rows` only has the
  // current page, so remember the amounts of the rows seen so far.
  const seenAmounts = useRef(new Map<number, CurrencyAmount>());

  rows?.forEach((row) => {
    seenAmounts.current.set(row.id, {
      amount: getAmount(row),
      currencyCode: row.currencyCode || currencyCode,
    });
  });
  const amounts = selectedIds.flatMap(
    (id) => seenAmounts.current.get(id) ?? [],
  );

  return <SelectedAmountsTotal amounts={amounts} label={label} />;
}

const Root = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 0 10px;
  white-space: nowrap;
`;

const Label = styled.span`
  font-size: 12px;
  color: var(--color-label-secondary);
`;

const Amount = styled.span`
  font-size: 14px;
  font-weight: 600;
  color: var(--color-label);
  font-variant-numeric: tabular-nums;
`;
