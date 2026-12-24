import {
  Button,
  Classes,
  NavbarDivider,
  NavbarGroup,
  Intent,
  Alignment,
} from '@blueprintjs/core';
import clsx from 'classnames';
import * as FF from 'fp-ts/function';
import { isEmpty } from 'lodash';
import React from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { useBillsListContext } from './BillsListProvider';
import { BillsUnpaidTotal } from './BillsUnpaidTotal';
import { useBulkDeleteBillsDialog } from './hooks/use-bulk-delete-bills-dialog';
import { withBills } from './withBills';
import { withBillsActions } from './withBillsActions';
import type { WithBillsProps } from './withBills';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import {
  If,
  Can,
  Icon,
  FormattedMessage as T,
  DashboardFilterButton,
  AdvancedFilterPopover,
  DashboardRowsHeightButton,
  DashboardActionsBar,
  SelectedRowsTotal,
  DashboardSearchButton,
} from '@/components';
import { BillAction, AbilitySubject } from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import {
  omitQuickFilterRoles,
  replaceAdvancedFilterRoles,
} from '@/constants/quickFilter';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { QuickFilter } from '@/containers/UnpaidSummary/QuickFilter';
import { StatusFilterPills } from '@/containers/UnpaidSummary/StatusFilterPills';
import { useSaveSettings } from '@/hooks/query';
import { useRefreshBills } from '@/hooks/query/bills';
import { useDownloadExportPdf } from '@/hooks/query/FinancialReports/use-export-pdf';

interface WithBillsActionsProps {
  setBillsTableState: (state: Record<string, any>) => void;
}

interface BillActionsBarProps
  extends Pick<WithBillsProps, 'billsSelectedRows'>,
    WithBillsActionsProps,
    WithDialogActionsProps {
  searchKeyword?: string;
  billsConditionsRoles: any[];
}

function BillActionsBar({
  searchKeyword = '',
  setBillsTableState,
  billsConditionsRoles,
  billsSelectedRows,
  openDialog,
}: BillActionsBarProps) {
  const { mutateAsync: saveSettings } = useSaveSettings();

  const history = useHistory();
  const { refresh } = useRefreshBills();

  const { bills, fields, billSettings, isBillsFetching } =
    useBillsListContext();
  const billsTableSize = billSettings?.tableSize as string | undefined;

  const { downloadAsync: downloadExportPdf } = useDownloadExportPdf();

  const handleClickNewBill = () => {
    history.push('/bills/new');
  };
  const handleRefreshBtnClick = () => {
    refresh();
  };
  const handleTableRowSizeChange = (size: any) => {
    saveSettings({
      options: [{ group: 'bills', key: 'tableSize', value: size }],
    });
  };
  const handleImportBtnClick = () => {
    history.push('/bills/import');
  };
  const handleExportBtnClick = () => {
    openDialog(DialogsName.Export, { resource: 'bill' });
  };
  const handlePrintBtnClick = () => {
    downloadExportPdf({ resource: 'Bill' });
  };
  const { openBulkDeleteDialog, isValidatingBulkDeleteBills } =
    useBulkDeleteBillsDialog();

  const handleBulkDelete = () => {
    openBulkDeleteDialog(billsSelectedRows);
  };

  if (!isEmpty(billsSelectedRows)) {
    return (
      <DashboardActionsBar>
        <NavbarGroup>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="trash-16" iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
            onClick={handleBulkDelete}
            disabled={isValidatingBulkDeleteBills}
          />
          <SelectedRowsTotal
            selectedIds={billsSelectedRows}
            rows={bills}
            getAmount={(row) => row.total}
          />
        </NavbarGroup>
      </DashboardActionsBar>
    );
  }

  return (
    <DashboardActionsBar>
      <NavbarGroup>
        <Can I={BillAction.Create} a={AbilitySubject.Bill}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'plus'} />}
            text={<T id={'new_bill'} />}
            onClick={handleClickNewBill}
          />
        </Can>
        <AdvancedFilterPopover
          advancedFilterProps={{
            conditions: omitQuickFilterRoles(billsConditionsRoles),
            defaultFieldKey: 'bill_number',
            fields: fields,
            onFilterChange: (filterConditions: any) => {
              setBillsTableState({
                filterRoles: replaceAdvancedFilterRoles(
                  billsConditionsRoles,
                  filterConditions,
                ),
              });
            },
          }}
        >
          <DashboardFilterButton
            conditionsCount={omitQuickFilterRoles(billsConditionsRoles).length}
          />
        </AdvancedFilterPopover>

        <If condition={false}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'trash-16'} iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
          />
        </If>
        <NavbarDivider />
        <Button
          className={clsx(Classes.MINIMAL, 'button--collapsible')}
          icon={<Icon icon={'print-16'} iconSize={16} />}
          text={<T id={'print'} />}
          aria-label={intl.get('print')}
          title={intl.get('print')}
          onClick={handlePrintBtnClick}
        />
        <Button
          className={clsx(Classes.MINIMAL, 'button--collapsible')}
          icon={<Icon icon={'file-import-16'} />}
          text={<T id={'import'} />}
          aria-label={intl.get('import')}
          title={intl.get('import')}
          onClick={handleImportBtnClick}
        />
        <Button
          className={clsx(Classes.MINIMAL, 'button--collapsible')}
          icon={<Icon icon={'file-export-16'} iconSize={16} />}
          text={<T id={'export'} />}
          aria-label={intl.get('export')}
          title={intl.get('export')}
          onClick={handleExportBtnClick}
        />
        <NavbarDivider />
        <DashboardRowsHeightButton
          initialValue={billsTableSize}
          onChange={handleTableRowSizeChange}
        />
        <NavbarDivider />
      </NavbarGroup>
      <NavbarGroup align={Alignment.RIGHT}>
        <StatusFilterPills
          filterRoles={billsConditionsRoles}
          onChange={setBillsTableState}
        />
        <BillsUnpaidTotal />
        <DashboardSearchButton
          value={searchKeyword}
          onChange={(searchKeyword) => setBillsTableState({ searchKeyword })}
          isLoading={isBillsFetching}
        />
        <QuickFilter
          fields={['vendor', 'account']}
          filterRoles={billsConditionsRoles}
          onChange={setBillsTableState}
        />
        <NavbarDivider />
        <Button
          className={Classes.MINIMAL}
          icon={<Icon icon="refresh-16" iconSize={14} />}
          onClick={handleRefreshBtnClick}
        />
      </NavbarGroup>
    </DashboardActionsBar>
  );
}

export const BillsActionsBar = FF.pipe(
  BillActionsBar,
  withDialogActions,
  withBills(({ billsTableState, billsSelectedRows }) => ({
    searchKeyword: billsTableState.searchKeyword,
    billsConditionsRoles: billsTableState.filterRoles,
    billsSelectedRows,
  })),
  withBillsActions,
);
