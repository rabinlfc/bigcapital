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
  PaperclipIcon,
  PlusIcon,
  TrashIcon,
} from '@blueprintjs/icons/next';
import { createColumnHelper } from '@tanstack/react-table';
import { countBy } from 'lodash';
import React, { useMemo } from 'react';
import intl from 'react-intl-universal';
import type { AttachTarget } from './AttachDocumentDialog';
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
import { useAbilityContext } from '@/hooks';
import { useAbilitiesFilter } from '@/hooks/utils/useAbilityContext';
import { formatBytes } from '@/utils/format-bytes';

export interface DocumentsTableActions {
  onViewDetails: (document: UploadedDocument) => void;
  onCreate: (document: UploadedDocument, path: string) => void;
  onAttach: (document: UploadedDocument, target: AttachTarget) => void;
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

/** Existing transactions that a document can be attached to. */
const ATTACH_OPTIONS: {
  type: AttachTarget;
  label: string;
  permission: { subject: string; ability: string };
}[] = [
  {
    type: 'Bill',
    label: 'documents.existing_bill',
    permission: { subject: AbilitySubject.Bill, ability: BillAction.Edit },
  },
  {
    type: 'SaleInvoice',
    label: 'documents.existing_invoice',
    permission: {
      subject: AbilitySubject.Invoice,
      ability: SaleInvoiceAction.Edit,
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

/**
 * Retrieves the types of transactions the user can attach documents to.
 */
function useAttachOptions() {
  const ability = useAbilityContext();
  const options = useAbilitiesFilter()(ATTACH_OPTIONS);

  return ability.can(AttachmentAction.Create, AbilitySubject.Attachment)
    ? options
    : [];
}

interface DocumentTransactionButtonProps
  extends Pick<DocumentsTableActions, 'onCreate' | 'onAttach'> {
  document: UploadedDocument;
}

/**
 * Button with a menu of the transactions to create from the given document, or
 * to attach it to.
 */
function DocumentTransactionButton({
  document,
  onCreate,
  onAttach,
}: DocumentTransactionButtonProps) {
  const createOptions = useCreateOptions();
  const attachOptions = useAttachOptions();

  if (createOptions.length === 0 && attachOptions.length === 0) return null;

  const attached = isAttached(document);

  return (
    // Prevents the cell click from opening the document preview.
    <span onClick={(event) => event.stopPropagation()}>
      <Popover
        placement={'bottom-end'}
        content={
          <Menu>
            {createOptions.length > 0 && (
              <MenuDivider title={intl.get('documents.create_new')} />
            )}
            {createOptions.map(({ type, path }) => (
              <MenuItem
                key={type}
                text={getTypeLabel(type)}
                disabled={attached}
                title={
                  attached ? intl.get('documents.already_attached') : undefined
                }
                onClick={() => onCreate(document, path)}
              />
            ))}
            {attachOptions.length > 0 && (
              <MenuDivider title={intl.get('documents.attach_to')} />
            )}
            {attachOptions.map(({ type, label }) => (
              <MenuItem
                key={type}
                text={intl.get(label)}
                onClick={() => onAttach(document, type)}
              />
            ))}
          </Menu>
        }
      >
        <Button small outlined endIcon={<CaretDownIcon />}>
          {intl.get('documents.create_or_attach')}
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
  payload: { onViewDetails, onCreate, onAttach, onDelete },
}: DocumentsActionsMenuProps) {
  const options = useCreateOptions();
  const attachOptions = useAttachOptions();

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
      {attachOptions.length > 0 && (
        <MenuItem
          icon={<PaperclipIcon />}
          text={intl.get('documents.attach_to')}
        >
          {attachOptions.map(({ type, label }) => (
            <MenuItem
              key={type}
              text={intl.get(label)}
              onClick={() => onAttach(original, type)}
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
  onAttach,
}: Pick<DocumentsTableActions, 'onCreate' | 'onAttach'>) {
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
          size: 175,
          enableSorting: false,
          cell: ({ row }) => (
            <DocumentTransactionButton
              document={row.original}
              onCreate={onCreate}
              onAttach={onAttach}
            />
          ),
        }),
      ]),
    [onCreate, onAttach],
  );
}
