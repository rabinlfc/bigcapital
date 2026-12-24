import React from 'react';
import styled from 'styled-components';
import { useReceiptDetailDrawerContext } from './ReceiptDetailDrawerProvider';
import { ReceiptDetailFooter } from './ReceiptDetailFooter';
import { ReceiptDetailHeader } from './ReceiptDetailHeader';
import { ReceiptDetailTable } from './ReceiptDetailTable';
import { ReceiptDetailTableFooter } from './ReceiptDetailTableFooter';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

export function ReceiptDetailTab() {
  const { receipt } = useReceiptDetailDrawerContext();

  return (
    <ReceiptDetailsOverviewRoot>
      <CommercialDocBox>
        <ReceiptDetailHeader />
        <ReceiptDetailTable />
        <ReceiptDetailTableFooter />
        <ReceiptDetailFooter />
        <AttachmentsDetails transaction={receipt} />
      </CommercialDocBox>
    </ReceiptDetailsOverviewRoot>
  );
}

const ReceiptDetailsOverviewRoot = styled.div``;
