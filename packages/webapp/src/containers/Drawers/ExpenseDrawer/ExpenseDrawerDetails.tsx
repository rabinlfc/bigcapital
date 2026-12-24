import React from 'react';
import styled from 'styled-components';
import { ExpenseDrawerActionBar } from './ExpenseDrawerActionBar';
import { ExpenseDrawerFooter } from './ExpenseDrawerFooter';
import { ExpenseDrawerHeader } from './ExpenseDrawerHeader';
import { useExpenseDrawerContext } from './ExpenseDrawerProvider';
import { ExpenseDrawerTable } from './ExpenseDrawerTable';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

/**
 * Expense view details.
 */
export function ExpenseDrawerDetails() {
  const { expense } = useExpenseDrawerContext();

  return (
    <ExpenseDetailsRoot>
      <ExpenseDrawerActionBar />

      <CommercialDocBox>
        <ExpenseDrawerHeader />
        <ExpenseDrawerTable />
        <ExpenseDrawerFooter />
        <AttachmentsDetails transaction={expense} />
      </CommercialDocBox>
    </ExpenseDetailsRoot>
  );
}

const ExpenseDetailsRoot = styled.div``;
