import * as FF from 'fp-ts/function';
import React from 'react';
import { useCustomerDetailsDrawerContext } from './CustomerDetailsDrawerProvider';
import { Can } from '@/components';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { DRAWERS } from '@/constants/drawers';
import {
  withDrawerActions,
  WithDrawerActionsProps,
} from '@/containers/Drawer/withDrawerActions';
import {
  ContactTransactionsRow,
  ContactTransactionsTable,
} from '@/containers/Drawers/ContactTransactions/ContactTransactionsTable';
import { getAllTimeDateRange } from '@/containers/Drawers/ContactTransactions/utils';
import { useCustomersTransactionsReport } from '@/hooks/query';

function CustomerTransactionsTable({ closeDrawer }: WithDrawerActionsProps) {
  const { customerId } = useCustomerDetailsDrawerContext();
  const query = React.useMemo(
    () => ({
      ...getAllTimeDateRange(),
      customersIds: [customerId],
      noneTransactions: false,
      noneZero: false,
    }),
    [customerId],
  );
  const { data, isLoading } = useCustomersTransactionsReport(query as any, {
    enabled: !!customerId,
  });

  return (
    <ContactTransactionsTable
      rows={data?.tableRows as ContactTransactionsRow[] | undefined}
      loading={isLoading}
      reportPath={'/financial-reports/transactions-by-customers'}
      onReportLinkClick={() => closeDrawer(DRAWERS.CUSTOMER_DETAILS)}
    />
  );
}

const CustomerTransactionsTableWithActions = FF.pipe(
  CustomerTransactionsTable,
  withDrawerActions,
);

/**
 * Customer transactions, shown to users allowed to read the customers
 * transactions report.
 */
export function CustomerTransactions() {
  return (
    <Can
      I={ReportsAction.READ_CUSTOMERS_TRANSACTIONS}
      a={AbilitySubject.Report}
    >
      <CustomerTransactionsTableWithActions />
    </Can>
  );
}
