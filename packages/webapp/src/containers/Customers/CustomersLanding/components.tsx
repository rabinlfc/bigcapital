import {
  Menu,
  MenuItem,
  MenuDivider,
  Intent,
  Tooltip,
  Position,
  Classes,
} from '@blueprintjs/core';
import {
  CopyIcon,
  FileLinesIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  TrashIcon,
} from '@blueprintjs/icons/next';
import { createColumnHelper } from '@tanstack/react-table';
import { useMemo } from 'react';
import intl from 'react-intl-universal';
import type { Customer } from '@bigcapital/sdk-ts';
import type { BP_TableFeatures } from '@bigcapitalhq/blueprintjs-react-table';
import { Can, Money, If } from '@/components';
import { ContactCell } from '@/components/Datatable/ContactCell';
import { CLASSES } from '@/constants';
import { CustomerAction, AbilitySubject } from '@/constants/abilityOption';
import { safeCallback } from '@/utils';

type ActionsMenuPayload = {
  onEdit?: (row: Customer) => void;
  onDelete?: (row: Customer) => void;
  onDuplicate?: (row: Customer) => void;
  onInactivate?: (row: Customer) => void;
  onActivate?: (row: Customer) => void;
  onViewDetails: (row: Customer) => void;
};

/**
 * Actions menu.
 */
export function ActionsMenu({
  row: { original },
  payload: {
    onEdit,
    onDelete,
    onDuplicate,
    onInactivate,
    onActivate,
    onViewDetails,
  },
}: {
  row: { original: Customer };
  payload: ActionsMenuPayload;
}) {
  return (
    <Menu>
      <MenuItem
        icon={<FileLinesIcon />}
        text={intl.get('view_details')}
        onClick={safeCallback(onViewDetails, original)}
      />
      <Can I={CustomerAction.Edit} a={AbilitySubject.Customer}>
        <MenuDivider />
        <MenuItem
          icon={<PencilIcon />}
          text={intl.get('edit_customer')}
          onClick={safeCallback(onEdit, original)}
        />
      </Can>
      <Can I={CustomerAction.Create} a={AbilitySubject.Customer}>
        <MenuItem
          icon={<CopyIcon />}
          text={intl.get('duplicate')}
          onClick={safeCallback(onDuplicate, original)}
        />
      </Can>
      <Can I={CustomerAction.Edit} a={AbilitySubject.Customer}>
        <If condition={original.active}>
          <MenuItem
            text={intl.get('inactivate_customer')}
            icon={<PauseIcon />}
            onClick={safeCallback(onInactivate, original)}
          />
        </If>
        <If condition={!original.active}>
          <MenuItem
            text={intl.get('activate_customer')}
            icon={<PlayIcon />}
            onClick={safeCallback(onActivate, original)}
          />
        </If>
      </Can>
      <Can I={CustomerAction.Delete} a={AbilitySubject.Customer}>
        <MenuDivider />
        <MenuItem
          icon={<TrashIcon />}
          text={intl.get('delete_customer')}
          intent={Intent.DANGER}
          onClick={safeCallback(onDelete, original)}
        />
      </Can>
    </Menu>
  );
}

/**
 * Phone number accessor.
 */
export function PhoneNumberAccessor(row: Customer) {
  return <div className={'work_phone'}>{row.personalPhone}</div>;
}

/**
 * Balance accessor.
 */
export function BalanceAccessor(row: Customer) {
  return <Money amount={row.closingBalance} currency={row.currencyCode} />;
}

/**
 * Total amount received from the customer, net of refunds.
 */
export function TotalReceivedAccessor(row: Customer) {
  return <Money amount={row.totalReceived ?? 0} currency={row.currencyCode} />;
}

/**
 * Note column accessor.
 */
export function NoteAccessor(row: Customer) {
  return (
    <If condition={Boolean(row.note)}>
      <Tooltip
        className={Classes.TOOLTIP_INDICATOR}
        content={row.note}
        position={Position.LEFT_TOP}
        hoverOpenDelay={50}
      >
        <FileLinesIcon />
      </Tooltip>
    </If>
  );
}

const column = createColumnHelper<BP_TableFeatures, Customer>();

export function useCustomersTableColumns() {
  return useMemo(
    () =>
      column.columns([
        column.accessor('displayName', {
          id: 'display_name',
          header: intl.get('display_name'),
          size: 280,
          cell: ({ row }) => <ContactCell contact={row.original} />,
        }),
        column.accessor('companyName', {
          id: 'company_name',
          header: intl.get('company_name'),
          size: 200,
          meta: { bodyCellInnerClassName: CLASSES.TEXT_MUTED },
        }),
        column.accessor('personalPhone', {
          id: 'work_phone',
          header: intl.get('phone_number'),
          size: 200,
          cell: ({ row }) => PhoneNumberAccessor(row.original),
          meta: { bodyCellInnerClassName: CLASSES.TEXT_MUTED },
        }),
        column.accessor('note', {
          id: 'note',
          header: intl.get('note'),
          size: 200,
          cell: ({ row }) => NoteAccessor(row.original),
          enableSorting: false,
          meta: { bodyCellClassName: CLASSES.TEXT_MUTED },
        }),
        column.accessor('totalReceived', {
          id: 'total_received',
          header: intl.get('customer.column.total_received'),
          size: 160,
          cell: ({ row }) => TotalReceivedAccessor(row.original),
          meta: { textAlign: 'right', bodyCellClassName: 'numeric-cell' },
        }),
        column.accessor('closingBalance', {
          id: 'balance',
          header: intl.get('receivable_balance'),
          size: 200,
          cell: ({ row }) => BalanceAccessor(row.original),
          meta: { textAlign: 'right', bodyCellClassName: 'numeric-cell' },
        }),
      ]),
    [],
  );
}
