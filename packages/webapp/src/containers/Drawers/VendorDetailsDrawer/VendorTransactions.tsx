import * as FF from 'fp-ts/function';
import React from 'react';
import { useVendorDetailsDrawerContext } from './VendorDetailsDrawerProvider';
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
import { useVendorsTransactionsReport } from '@/hooks/query';

function VendorTransactionsTable({ closeDrawer }: WithDrawerActionsProps) {
  const { vendorId } = useVendorDetailsDrawerContext();
  const query = React.useMemo(
    () => ({
      ...getAllTimeDateRange(),
      vendorsIds: [vendorId],
      noneTransactions: false,
      noneZero: false,
    }),
    [vendorId],
  );
  const { data, isLoading } = useVendorsTransactionsReport(query as any, {
    enabled: !!vendorId,
  });

  return (
    <ContactTransactionsTable
      rows={data?.table?.rows as ContactTransactionsRow[] | undefined}
      loading={isLoading}
      reportPath={'/financial-reports/transactions-by-vendors'}
      onReportLinkClick={() => closeDrawer(DRAWERS.VENDOR_DETAILS)}
    />
  );
}

const VendorTransactionsTableWithActions = FF.pipe(
  VendorTransactionsTable,
  withDrawerActions,
);

/**
 * Vendor transactions, shown to users allowed to read the vendors
 * transactions report.
 */
export function VendorTransactions() {
  return (
    <Can I={ReportsAction.READ_VENDORS_TRANSACTIONS} a={AbilitySubject.Report}>
      <VendorTransactionsTableWithActions />
    </Can>
  );
}
