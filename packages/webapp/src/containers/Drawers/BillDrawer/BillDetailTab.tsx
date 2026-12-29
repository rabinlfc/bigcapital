import React from 'react';
import { BillDetailFooter } from './BillDetailFooter';
import { BillDetailHeader } from './BillDetailHeader';
import { BillDetailTable } from './BillDetailTable';
import { BillDetailTableFooter } from './BillDetailTableFooter';
import { useBillDrawerContext } from './BillDrawerProvider';
import type { AttachmentFile } from '@/containers/Attachments/UploadAttachmentsPopoverContent';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';
import { AttachmentTotals } from '@/containers/Attachments/AttachmentTotals';
import { BatchMovementsSection } from '@/ee/batches/components';

/**
 * Bill detail panel tab.
 */
export function BillDetailTab() {
  const { bill } = useBillDrawerContext();

  return (
    <CommercialDocBox>
      <AttachmentTotals
        attachments={bill?.attachments as AttachmentFile[] | undefined}
        total={bill?.total ?? 0}
        currencyCode={bill?.currencyCode ?? ''}
      />
      <BillDetailHeader />
      <BillDetailTable />
      <BillDetailTableFooter />
      <BatchMovementsSection batches={bill?.batches ?? []} direction={'in'} />
      <BillDetailFooter />
      <AttachmentsDetails transaction={bill} />
    </CommercialDocBox>
  );
}
