import {
  Button,
  Classes,
  NavbarDivider,
  NavbarGroup,
  Intent,
  Alignment,
  Menu,
  MenuItem,
  Popover,
  PopoverInteractionKind,
  Position,
} from '@blueprintjs/core';
import clsx from 'classnames';
import * as FF from 'fp-ts/function';
import { isEmpty } from 'lodash';
import React from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { useBulkDeleteInvoicesDialog } from '../hooks/use-bulk-delete-accounts-dialog';
import { useInvoicesListContext } from './InvoicesListProvider';
import { InvoicesUnpaidTotal } from './InvoicesUnpaidTotal';
import { withInvoiceActions } from './withInvoiceActions';
import { withInvoices } from './withInvoices';
import type { WithInvoiceActionsProps } from './withInvoiceActions';
import type { WithInvoicesProps } from './withInvoices';
import type { WithDialogActionsProps } from '@/containers/Dialog/withDialogActions';
import type { WithDrawerActionsProps } from '@/containers/Drawer/withDrawerActions';
import {
  Can,
  Icon,
  FormattedMessage as T,
  AdvancedFilterPopover,
  DashboardFilterButton,
  DashboardRowsHeightButton,
  DashboardActionsBar,
  SelectedRowsTotal,
  DashboardSearchButton,
} from '@/components';
import { SaleInvoiceAction, AbilitySubject } from '@/constants/abilityOption';
import { DialogsName } from '@/constants/dialogs';
import { DRAWERS } from '@/constants/drawers';
import {
  omitQuickFilterRoles,
  replaceAdvancedFilterRoles,
} from '@/constants/quickFilter';
import { withDialogActions } from '@/containers/Dialog/withDialogActions';
import { withDrawerActions } from '@/containers/Drawer/withDrawerActions';
import { QuickFilter } from '@/containers/UnpaidSummary/QuickFilter';
import { StatusFilterPills } from '@/containers/UnpaidSummary/StatusFilterPills';
import { useSaveSettings } from '@/hooks/query';
import { useDownloadExportPdf } from '@/hooks/query/FinancialReports/use-export-pdf';
import { useRefreshInvoices } from '@/hooks/query/invoices';

interface InvoiceActionsBarProps
  extends Pick<WithInvoicesProps, 'invoicesSelectedRows'>,
    WithInvoiceActionsProps,
    WithDialogActionsProps,
    WithDrawerActionsProps {
  searchKeyword?: string;
  invoicesFilterRoles: any[];
}

function InvoiceActionsBar({
  searchKeyword = '',
  setInvoicesTableState,
  invoicesFilterRoles,
  invoicesSelectedRows = [],
  openDialog,
  openDrawer,
}: InvoiceActionsBarProps) {
  const { mutateAsync: saveSettings } = useSaveSettings();

  const history = useHistory();
  const { openBulkDeleteDialog, isValidatingBulkDeleteInvoices } =
    useBulkDeleteInvoicesDialog();

  const { invoices, invoicesFields, invoiceSettings, isInvoicesFetching } =
    useInvoicesListContext();
  const invoicesTableSize = invoiceSettings?.tableSize as string | undefined;

  const { downloadAsync: downloadExportPdf } = useDownloadExportPdf();

  const handleClickNewInvoice = () => {
    history.push('/invoices/new');
  };

  const { refresh } = useRefreshInvoices();

  const handleRefreshBtnClick = () => {
    refresh();
  };

  const handleTableRowSizeChange = (size: any) => {
    saveSettings({
      options: [{ group: 'salesInvoices', key: 'tableSize', value: size }],
    });
  };

  const handleImportBtnClick = () => {
    history.push('/invoices/import');
  };

  const handleExportBtnClick = () => {
    openDialog(DialogsName.Export, { resource: 'sale_invoice' });
  };
  const handlePrintBtnClick = () => {
    downloadExportPdf({ resource: 'SaleInvoice' });
  };

  const handleCustomizeBtnClick = () => {
    openDrawer(DRAWERS.BRANDING_TEMPLATES, { resource: 'SaleInvoice' });
  };

  const handleBulkDelete = () => {
    openBulkDeleteDialog(invoicesSelectedRows);
  };

  if (!isEmpty(invoicesSelectedRows)) {
    return (
      <DashboardActionsBar>
        <NavbarGroup>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon="trash-16" iconSize={16} />}
            text={<T id={'delete'} />}
            intent={Intent.DANGER}
            onClick={handleBulkDelete}
            disabled={isValidatingBulkDeleteInvoices}
          />
          <SelectedRowsTotal
            selectedIds={invoicesSelectedRows}
            rows={invoices}
            getAmount={(row) => row.total}
          />
        </NavbarGroup>
      </DashboardActionsBar>
    );
  }

  return (
    <DashboardActionsBar>
      <NavbarGroup>
        <Can I={SaleInvoiceAction.Create} a={AbilitySubject.Invoice}>
          <Button
            className={Classes.MINIMAL}
            icon={<Icon icon={'plus'} />}
            text={<T id={'new_invoice'} />}
            onClick={handleClickNewInvoice}
          />
        </Can>
        <AdvancedFilterPopover
          advancedFilterProps={{
            conditions: omitQuickFilterRoles(invoicesFilterRoles),
            defaultFieldKey: 'invoice_no',
            fields: invoicesFields,
            onFilterChange: (filterConditions: any) => {
              setInvoicesTableState({
                filterRoles: replaceAdvancedFilterRoles(
                  invoicesFilterRoles,
                  filterConditions,
                ),
              });
            },
          }}
        >
          <DashboardFilterButton
            conditionsCount={omitQuickFilterRoles(invoicesFilterRoles).length}
          />
        </AdvancedFilterPopover>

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
          initialValue={invoicesTableSize}
          onChange={handleTableRowSizeChange}
        />
        <NavbarDivider />
      </NavbarGroup>
      <NavbarGroup align={Alignment.RIGHT}>
        <StatusFilterPills
          filterRoles={invoicesFilterRoles}
          onChange={setInvoicesTableState}
        />
        <InvoicesUnpaidTotal />
        <DashboardSearchButton
          value={searchKeyword}
          onChange={(searchKeyword) => setInvoicesTableState({ searchKeyword })}
          isLoading={isInvoicesFetching}
        />
        <QuickFilter
          fields={['customer', 'account']}
          filterRoles={invoicesFilterRoles}
          onChange={setInvoicesTableState}
        />
        <Popover
          minimal={true}
          interactionKind={PopoverInteractionKind.CLICK}
          position={Position.BOTTOM_RIGHT}
          modifiers={{
            offset: { options: { offset: [0, 4] } },
          }}
          content={
            <Menu>
              <MenuItem
                onClick={handleCustomizeBtnClick}
                text={'Customize Templates'}
              />
            </Menu>
          }
        >
          <Button icon={<Icon icon="cog-16" iconSize={16} />} minimal={true} />
        </Popover>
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

export const InvoicesActionsBar = FF.pipe(
  InvoiceActionsBar,
  withDrawerActions,
  withDialogActions,
  withInvoices(({ invoicesTableState, invoicesSelectedRows }) => ({
    searchKeyword: invoicesTableState.searchKeyword,
    invoicesFilterRoles: invoicesTableState.filterRoles,
    invoicesSelectedRows,
  })),
  withInvoiceActions,
);
