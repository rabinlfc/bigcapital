import React from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { BillForm } from './BillForm';
import { BillFormProvider } from './BillFormProvider';
import { DRAWERS } from '@/constants/drawers';
import { index as BillDrawer } from '@/containers/Drawers/BillDrawer';

import '@/style/pages/Bills/PageForm.scss';

export function BillFormPage() {
  const { id } = useParams<{ id?: string }>();
  const billId = id ? parseInt(id, 10) : undefined;

  // `/bills/new?duplicate_from=:id` pre-fills a new bill from an existing one.
  const { search } = useLocation();
  const duplicateFrom = parseInt(
    new URLSearchParams(search).get('duplicate_from') ?? '',
    10,
  );
  const duplicateFromBillId =
    !billId && Number.isFinite(duplicateFrom) ? duplicateFrom : undefined;

  return (
    <BillFormProvider
      key={duplicateFromBillId ?? 'bill'}
      billId={billId}
      duplicateFromBillId={duplicateFromBillId}
    >
      <BillForm />
      <BillDrawer name={DRAWERS.BILL_DETAILS} />
    </BillFormProvider>
  );
}
