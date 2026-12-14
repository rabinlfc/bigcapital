import React from 'react';
import styled from 'styled-components';
import {
  useManualJournalSubtotalFormatted,
  useManualJournalTotalFormatted,
} from './utils';
import {
  T,
  TotalLines,
  TotalLine,
  TotalLineBorderStyle,
  TotalLineTextStyle,
} from '@/components';

export function MakeJournalFormFooterRight() {
  const formattedSubtotal = useManualJournalSubtotalFormatted();
  const formattedTotal = useManualJournalTotalFormatted();

  return (
    <MakeJouranlTotalLines>
      <TotalLine
        title={<T id={'make_journal.label.subtotal'} />}
        value={formattedSubtotal}
        borderStyle={TotalLineBorderStyle.None}
      />
      <TotalLine
        title={<T id={'make_journal.label.total'} />}
        value={formattedTotal}
        textStyle={TotalLineTextStyle.Bold}
      />
    </MakeJouranlTotalLines>
  );
}

const MakeJouranlTotalLines = styled(TotalLines)`
  --x-color-text: var(--color-label-secondary);

  width: 100%;
  color: var(--x-color-text);
`;
