import {
  Button,
  Dialog,
  DialogBody,
  DialogFooter,
  HTMLTable,
  InputGroup,
  Intent,
  Radio,
  Spinner,
} from '@blueprintjs/core';
import { SearchIcon } from '@blueprintjs/icons/next';
import { useState } from 'react';
import intl from 'react-intl-universal';
import { useDebounce } from 'react-use';
import styles from './Documents.module.scss';
import type { UploadedDocument } from '@bigcapital/sdk-ts';
import type { ApiError } from 'openapi-typescript-fetch';
import { AppToaster, EmptyStatus } from '@/components';
import { useBills, useInvoices } from '@/hooks/query';
import { useLinkAttachment } from '@/hooks/query/attachments';

/** Types of the transactions a document can be attached to from the list. */
export type AttachTarget = 'Bill' | 'SaleInvoice';

interface TargetTransaction {
  id: number;
  number?: string | null;
  contactName?: string;
  date?: string;
  amount?: string;
}

const TYPING_DELAY = 300;
const RESULTS_COUNT = 10;

const TARGET_LABELS: Record<
  AttachTarget,
  { title: string; number: string; contact: string }
> = {
  Bill: {
    title: 'documents.attach_to_bill',
    number: 'bill_number',
    contact: 'vendor_name',
  },
  SaleInvoice: {
    title: 'documents.attach_to_invoice',
    number: 'invoice_no',
    contact: 'customer_name',
  },
};

/**
 * Retrieves the newest bills or invoices that match the keyword.
 */
function useTargetTransactions(target: AttachTarget, keyword: string) {
  const query = {
    page: 1,
    pageSize: RESULTS_COUNT,
    ...(keyword && { searchKeyword: keyword }),
  };
  const isBill = target === 'Bill';
  const bills = useBills(query, { enabled: isBill });
  const invoices = useInvoices(query, { enabled: !isBill });

  const transactions: TargetTransaction[] | undefined = isBill
    ? bills.data?.data?.map((bill) => ({
        id: bill.id,
        number: bill.billNumber,
        contactName: bill.vendor?.displayName,
        date: bill.formattedBillDate,
        amount: bill.totalFormatted,
      }))
    : invoices.data?.data?.map((invoice) => ({
        id: invoice.id,
        number: invoice.invoiceNo,
        contactName: invoice.customer?.displayName,
        date: invoice.invoiceDateFormatted,
        amount: invoice.totalFormatted,
      }));

  return { transactions, isError: (isBill ? bills : invoices).isError };
}

/**
 * Describes why the document could not be attached.
 */
const getAttachError = (error: unknown): string => {
  const errors: { type: string }[] | undefined = (error as ApiError | undefined)
    ?.data?.errors;

  return intl.get(
    errors?.some(({ type }) => type === 'DOCUMENT_LINK_ALREADY_LINKED')
      ? 'documents.attach_already_linked'
      : 'documents.attach_failed',
  );
};

interface AttachDocumentDialogProps {
  document: UploadedDocument;
  target: AttachTarget;
  onClose: () => void;
}

/**
 * Searches the existing bills or invoices for the one to attach the document to.
 */
export function AttachDocumentDialog({
  document,
  target,
  onClose,
}: AttachDocumentDialogProps) {
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { transactions, isError } = useTargetTransactions(target, keyword);
  const { mutateAsync: linkDocument, isPending } = useLinkAttachment();
  const labels = TARGET_LABELS[target];

  useDebounce(() => setKeyword(search.trim()), TYPING_DELAY, [search]);

  const linkedIds = document.links
    .filter(({ modelRef }) => modelRef === target)
    .map(({ modelId }) => modelId);

  // The selected one may not match the keyword after another search.
  const selected = transactions?.find(({ id }) => id === selectedId);

  /**
   * Attaches the document to the selected transaction and closes the dialog.
   */
  const handleAttach = async () => {
    if (!selected) return;
    try {
      await linkDocument({
        documentKey: document.key,
        modelRef: target,
        modelId: selected.id,
      });
      AppToaster.show({
        message: intl.get('documents.attach_success', {
          number: selected.number || `#${selected.id}`,
        }),
        intent: Intent.SUCCESS,
      });
      onClose();
    } catch (error) {
      AppToaster.show({
        message: getAttachError(error),
        intent: Intent.DANGER,
      });
    }
  };

  return (
    <Dialog
      isOpen
      title={intl.get(labels.title)}
      onClose={onClose}
      canOutsideClickClose={!isPending}
      style={{ width: 720 }}
    >
      <DialogBody>
        <p className={styles.attachDocumentName}>
          <bdi>{document.originName}</bdi>
        </p>
        <InputGroup
          autoFocus
          type="search"
          leftElement={<SearchIcon />}
          placeholder={intl.get('documents.attach_search')}
          aria-label={intl.get('documents.attach_search')}
          value={search}
          onValueChange={setSearch}
        />
        <div className={styles.attachResults}>
          {isError ? (
            <EmptyStatus title={intl.get('documents.attach_load_failed')} />
          ) : !transactions ? (
            <Spinner size={32} />
          ) : transactions.length === 0 ? (
            <EmptyStatus title={intl.get('documents.attach_no_results')} />
          ) : (
            <HTMLTable compact interactive>
              <thead>
                <tr>
                  <th>{intl.get(labels.number)}</th>
                  <th>{intl.get(labels.contact)}</th>
                  <th>{intl.get('date')}</th>
                  <th className={styles.attachAmount}>{intl.get('amount')}</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((transaction) => {
                  const { id, number, contactName, date, amount } = transaction;
                  const isLinked = linkedIds.includes(id);

                  return (
                    <tr
                      key={id}
                      onClick={() => !isLinked && setSelectedId(id)}
                      title={
                        isLinked
                          ? intl.get('documents.attach_already_linked')
                          : undefined
                      }
                    >
                      <td>
                        <Radio
                          name="attach-transaction"
                          checked={id === selected?.id}
                          disabled={isLinked}
                          onChange={() => setSelectedId(id)}
                          labelElement={<bdi>{number || `#${id}`}</bdi>}
                        />
                      </td>
                      <td>{contactName}</td>
                      <td>{date}</td>
                      <td className={styles.attachAmount}>{amount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </HTMLTable>
          )}
        </div>
      </DialogBody>
      <DialogFooter
        actions={
          <>
            <Button
              onClick={onClose}
              disabled={isPending}
              text={intl.get('cancel')}
            />
            <Button
              intent={Intent.PRIMARY}
              disabled={!selected}
              loading={isPending}
              onClick={handleAttach}
              text={intl.get('documents.attach')}
            />
          </>
        }
      />
    </Dialog>
  );
}
