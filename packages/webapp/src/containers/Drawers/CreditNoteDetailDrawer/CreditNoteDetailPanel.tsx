import React from 'react';
import { useCreditNoteDetailDrawerContext } from './CreditNoteDetailDrawerProvider';
import { CreditNoteDetailFooter } from './CreditNoteDetailFooter';
import { CreditNoteDetailHeader } from './CreditNoteDetailHeader';
import { CreditNoteDetailTable } from './CreditNoteDetailTable';
import { CreditNoteDetailTableFooter } from './CreditNoteDetailTableFooter';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Credit note details panel.
 */
export function CreditNoteDetailPanel() {
  const { creditNote } = useCreditNoteDetailDrawerContext();

  return (
    <CommercialDocBox>
      <CreditNoteDetailHeader />
      <CreditNoteDetailTable />
      <CreditNoteDetailTableFooter />
      <CreditNoteDetailFooter />
      <AttachmentsDetails transaction={creditNote} />
    </CommercialDocBox>
  );
}
