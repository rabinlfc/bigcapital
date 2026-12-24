import React from 'react';
import styled from 'styled-components';
import { ManualJournalDrawerActionBar } from './ManualJournalDrawerActionBar';
import { ManualJournalDrawerFooter } from './ManualJournalDrawerFooter';
import { ManualJournalDrawerHeader } from './ManualJournalDrawerHeader';
import { useManualJournalDrawerContext } from './ManualJournalDrawerProvider';
import { ManualJournalDrawerTable } from './ManualJournalDrawerTable';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Manual journal view details.
 */
export function ManualJournalDrawerDetails() {
  const { manualJournal } = useManualJournalDrawerContext();

  return (
    <ManualJournalDetailsRoot>
      <ManualJournalDrawerActionBar />

      <CommercialDocBox>
        <ManualJournalDrawerHeader />
        <ManualJournalDrawerTable />
        <ManualJournalDrawerFooter />
        <AttachmentsDetails transaction={manualJournal} />
      </CommercialDocBox>
    </ManualJournalDetailsRoot>
  );
}

const ManualJournalDetailsRoot = styled.div``;
