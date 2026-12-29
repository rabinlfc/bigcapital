import {
  Button,
  Colors,
  Intent,
  Menu,
  MenuDivider,
  MenuItem,
  Popover,
  Tag,
} from '@blueprintjs/core';
import {
  CaretDownIcon,
  FileLinesIcon,
  PlusIcon,
  TrashIcon,
} from '@blueprintjs/icons/next';
import { createColumnHelper } from '@tanstack/react-table';
import { countBy } from 'lodash';
import React, { useMemo } from 'react';
import intl from 'react-intl-universal';
import type { UploadedDocument } from '@bigcapital/sdk-ts';
import type { BP_TableFeatures } from '@bigcapitalhq/blueprintjs-react-table';
import { Can, FormatDate, Group } from '@/components';
import {
  AbilitySubject,
  AttachmentAction,
  BillAction,
  CreditNoteAction,
  SaleInvoiceAction,
  VendorCreditAction,
} from '@/constants/abilityOption';
import { useAbilitiesFilter } from '@/hooks/utils/useAbilityContext';
import { formatBytes } from '@/utils/format-bytes';

export interface DocumentsTableActions {
  onViewDetails: (document: UploadedDocument) => void;
  onCreate: (document: UploadedDocument, path: string) => void;
  onDelete: (document: UploadedDocument) => void;
}

/** Transactions that can be created from a document. */
const CREATE_OPTIONS = [
  {
    type: 'Bill',
    path: '/bills/new',
    permission: { subject: AbilitySubject.Bill, ability: BillAction.Create },
  },
  {
    type: 'SaleInvoice',
    path: '/invoices/new',
    permission: {
      subject: AbilitySubject.Invoice,
      ability: SaleInvoiceAction.Create,
    },
  },
  {
    type: 'VendorCredit',
    path: '/vendor-credits/new',
    permission: {
      subject: AbilitySubject.VendorCredit,
      ability: VendorCreditAction.Create,
    },
  },
  {
    type: 'CreditNote',
    path: '/credit-notes/new',
    permission: {
      subject: AbilitySubject.CreditNote,
      ability: CreditNoteAction.Create,
    },
  },
];

/** Colors of the attached transactions tags by the transaction type. */
const TYPE_COLORS: Record<string, string> = {
  Bill: Colors.ORANGE3,
  SaleInvoice: Colors.BLUE3,
  VendorCredit: Colors.VIOLET3,
  CreditNote: Colors.TURQUOISE3,
  Expense: Colors.RED3,
  ManualJournal: Colors.INDIGO3,
  SaleReceipt: Colors.GREEN3,
  SaleEstimate: Colors.GOLD3,
  BillPayment: Colors.ROSE3,
  PaymentReceived: Colors.LIME3,
};

/** Mixes the text color with the theme's so it reads in light and dark mode. */
const getTypeTagStyle = (type: string): React.CSSProperties => {
  const color = TYPE_COLORS[type] ?? Colors.GRAY3;
  return {
    backgroundColor: `color-mix(in srgb, ${color} 20%, transparent)`,
    color: `color-mix(in srgb, ${color} 60%, var(--color-label))`,
  };
};

/** A document already attached to a transaction can't create another one. */
const isAttached = (document: UploadedDocument) => document.links.length > 0;

const getTypeLabel = (type: string): string =>
  intl.get(`documents.type.${type}`) || type;

function useCreateOptions() {
  const abilitiesFilter = useAbilitiesFilter();
  return abilitiesFilter(CREATE_OPTIONS);
}

interface CreateFromDocumentProps {
  document: UploadedDocument;
  onCreate: DocumentsTableActions['onCreate'];
}

/**
 * Button with a menu of the transactions to create from the given document.
 */
function CreateFromDocumentButton({
  document,
  onCreate,
}: CreateFromDocumentProps) {
  const options = useCreateOptions();

  if (options.length === 0) return null;

  const disabled = isAttached(document);

  return (
    // Prevents the cell click from opening the document preview.
    <span
      title={disabled ? intl.get('documents.already_attached') : undefined}
      onClick={(event) => event.stopPropagation()}
    >
      <Popover
        disabled={disabled}
        placement={'bottom-end'}
        content={
          <Menu>
            {options.map(({ type, path }) => (
              <MenuItem
                key={type}
                text={getTypeLabel(type)}
                onClick={() => onCreate(document, path)}
              />
            ))}
          </Menu>
        }
      >
        <Button small outlined endIcon={<CaretDownIcon />} disabled={disabled}>
          {intl.get('documents.create')}
        </Button>
      </Popover>
    </span>
  );
}

interface DocumentsActionsMenuProps {
  row: { original: UploadedDocument };
  payload: DocumentsTableActions;
}

/**
 * Documents table row context menu.
 */
export function DocumentsActionsMenu({
  row: { original },
  payload: { onViewDetails, onCreate, onDelete },
}: DocumentsActionsMenuProps) {
  const options = useCreateOptions();

  return (
    <Menu>
      <MenuItem
        icon={<FileLinesIcon />}
        text={intl.get('documents.view')}
        onClick={() => onViewDetails(original)}
      />
      {options.length > 0 && (
        <MenuItem
          icon={<PlusIcon />}
          text={intl.get('documents.create')}
          disabled={isAttached(original)}
        >
          {options.map(({ type, path }) => (
            <MenuItem
              key={type}
              text={getTypeLabel(type)}
              onClick={() => onCreate(original, path)}
            />
          ))}
        </MenuItem>
      )}
      <Can I={AttachmentAction.Delete} a={AbilitySubject.Attachment}>
        <MenuDivider />
        <MenuItem
          icon={<TrashIcon />}
          text={intl.get('documents.delete')}
          intent={Intent.DANGER}
          onClick={() => onDelete(original)}
        />
      </Can>
    </Menu>
  );
}

/**
 * Tags of the transactions types that the document is attached to.
 */
function DocumentLinks({ links }: Pick<UploadedDocument, 'links'>) {
  const countByType = Object.entries(countBy(links, 'modelRef'));

  return (
    <Group spacing={4}>
      {countByType.map(([type, count]) => (
        <Tag key={type} minimal round style={getTypeTagStyle(type)}>
          {getTypeLabel(type)}
          {count > 1 ? ` × ${count}` : ''}
        </Tag>
      ))}
    </Group>
  );
}

const column = createColumnHelper<BP_TableFeatures, UploadedDocument>();

export function useDocumentsColumns({
  onCreate,
}: Pick<DocumentsTableActions, 'onCreate'>) {
  return useMemo(
    () =>
      column.columns([
        column.accessor('originName', {
          id: 'name',
          header: intl.get('documents.name'),
          size: 320,
          enableSorting: false,
        }),
        column.accessor('size', {
          id: 'size',
          header: intl.get('documents.size'),
          size: 110,
          enableSorting: false,
          cell: ({ getValue }) => formatBytes(getValue() ?? 0),
        }),
        column.accessor('createdAt', {
          id: 'created_at',
          header: intl.get('documents.uploaded_on'),
          size: 150,
          enableSorting: false,
          cell: ({ getValue }) => <FormatDate value={getValue()} />,
        }),
        column.accessor((document) => document.links.length, {
          id: 'links',
          header: intl.get('documents.attached_to'),
          size: 240,
          enableSorting: false,
          cell: ({ row }) => <DocumentLinks links={row.original.links} />,
        }),
        column.accessor('id', {
          id: 'create',
          header: '',
          size: 130,
          enableSorting: false,
          cell: ({ row }) => (
            <CreateFromDocumentButton
              document={row.original}
              onCreate={onCreate}
            />
          ),
        }),
      ]),
    [onCreate],
  );
}
