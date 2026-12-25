import { Button, HTMLTable, Intent, Tag } from '@blueprintjs/core';
import { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './GmailInvoices.module.scss';
import type { FetchedAttachment } from './utils';
import { FormatDate } from '@/components';
import { formatBytes } from '@/utils/format-bytes';

const PAGE_SIZE = 100;

interface AttachmentsTableProps {
  attachments: FetchedAttachment[];
  emptyMessage: string;
  /** The attachments being downloaded or saved. */
  busyKeys: string[];
  onPreview: (attachment: FetchedAttachment) => void;
  onSave: (attachment: FetchedAttachment) => void;
  onDiscard: (attachment: FetchedAttachment) => void;
  onBlock: (attachment: FetchedAttachment) => void;
}

const getMessageUrl = ({ account, messageId }: FetchedAttachment): string =>
  `https://mail.google.com/mail/?authuser=${encodeURIComponent(account)}#all/${encodeURIComponent(messageId)}`;

const STATUS_INTENTS: Record<string, Intent> = {
  saved: Intent.SUCCESS,
  invoice: Intent.PRIMARY,
  unchecked: Intent.WARNING,
};

function AttachmentStatus({ decision, verdict }: FetchedAttachment) {
  const status = decision ?? verdict;

  return (
    <Tag minimal round intent={STATUS_INTENTS[status] ?? Intent.NONE}>
      {intl.get(`gmail_invoices.status.${status}`)}
    </Tag>
  );
}

/** The attachments with the buttons to save or discard each of them. */
export function AttachmentsTable({
  attachments,
  emptyMessage,
  busyKeys,
  onPreview,
  onSave,
  onDiscard,
  onBlock,
}: AttachmentsTableProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  if (attachments.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }
  return (
    <div className={styles.tableWrapper}>
      <HTMLTable className={styles.table}>
        <thead>
          <tr>
            <th>{intl.get('gmail_invoices.attachment')}</th>
            <th>{intl.get('gmail_invoices.email')}</th>
            <th>{intl.get('gmail_invoices.date')}</th>
            <th>{intl.get('gmail_invoices.status')}</th>
            <th aria-label={intl.get('gmail_invoices.actions')} />
          </tr>
        </thead>
        <tbody>
          {attachments.slice(0, visibleCount).map((attachment) => {
            const isBusy = busyKeys.includes(attachment.key);

            return (
              <tr key={attachment.key}>
                <td>
                  <button
                    type="button"
                    className={styles.name}
                    disabled={isBusy}
                    onClick={() => onPreview(attachment)}
                  >
                    {attachment.name}
                  </button>
                  <small>{formatBytes(attachment.size)}</small>
                </td>
                <td>
                  <a
                    href={getMessageUrl(attachment)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {attachment.subject ||
                      intl.get('gmail_invoices.no_subject')}
                  </a>
                  <small title={attachment.senderAddress}>
                    {attachment.sender}
                  </small>
                </td>
                <td className={styles.nowrap}>
                  <FormatDate value={new Date(attachment.date)} />
                </td>
                <td className={styles.nowrap}>
                  <AttachmentStatus {...attachment} />
                </td>
                <td className={styles.actions}>
                  {attachment.decision !== 'saved' && (
                    <Button
                      size="small"
                      intent={Intent.PRIMARY}
                      loading={isBusy}
                      onClick={() => onSave(attachment)}
                    >
                      {intl.get('gmail_invoices.save')}
                    </Button>
                  )}
                  {!attachment.decision && (
                    <Button
                      size="small"
                      disabled={isBusy}
                      onClick={() => onDiscard(attachment)}
                    >
                      {intl.get('gmail_invoices.discard')}
                    </Button>
                  )}
                  {attachment.decision !== 'saved' && (
                    <Button
                      size="small"
                      variant="minimal"
                      disabled={isBusy}
                      onClick={() => onBlock(attachment)}
                    >
                      {intl.get('gmail_invoices.block_sender')}
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </HTMLTable>
      {attachments.length > visibleCount && (
        <Button
          variant="minimal"
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
        >
          {intl.get('gmail_invoices.show_more')}
        </Button>
      )}
    </div>
  );
}
