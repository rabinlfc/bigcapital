import { useCallback, useEffect, useRef, useState } from 'react';
import {
  downloadAttachment,
  fetchMessage,
  fetchMessageIds,
  GmailApiError,
} from './gmailApi';
import {
  buildSearchQuery,
  getMessageAttachments,
  getMessageKey,
  getSenderAddress,
  isSenderBlocked,
  MAX_CLASSIFIED_SIZE,
} from './utils';
import type { GmailSession } from './useGmailConnection';
import type { GmailInvoicesActions } from './useGmailInvoicesState';
import type { AttachmentVerdict, FetchedAttachment } from './utils';
import { useClassifyInvoice } from '@/hooks/query/ai-assistant';

export interface FetchProgress {
  /** Null while the emails are being searched. */
  total: number | null;
  read: number;
}

/** The statuses of a file that can't be read, the next ones still may be. */
const UNREADABLE_FILE_STATUSES = [413, 422];

/**
 * Reads the emails one by one and asks the local AI which of their attachments
 * are invoices. The emails that were already read are skipped, and those of the
 * blocked senders too.
 */
export function useFetchInvoices(actions: GmailInvoicesActions) {
  const classify = useClassifyInvoice();
  const [progress, setProgress] = useState<FetchProgress | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => controllerRef.current?.abort(), []);

  // Leaving the page stops the fetch, the next one continues from there.
  useEffect(() => stop, [stop]);

  /**
   * Retrieves the number of the invoices found, or null if it was stopped.
   */
  const fetchInvoices = async (
    { token, account }: GmailSession,
    sinceDate: string,
  ): Promise<number | null> => {
    const controller = new AbortController();
    const { signal } = controller;

    const getVerdict = async (
      attachment: Pick<FetchedAttachment, 'size' | 'subject' | 'name'>,
      download: () => Promise<File>,
    ): Promise<AttachmentVerdict> => {
      if (attachment.size > MAX_CLASSIFIED_SIZE) return 'unchecked';
      const file = await download();

      try {
        const isInvoice = await classify(file, attachment, signal);
        return isInvoice ? 'invoice' : 'not_invoice';
      } catch (error) {
        const { status } = error as { status?: number };
        if (UNREADABLE_FILE_STATUSES.includes(status ?? 0)) return 'unchecked';
        throw error;
      }
    };

    /** Retrieves the number of the invoices, or null if the sender is blocked. */
    const readMessage = async (id: string): Promise<number | null> => {
      const message = await fetchMessage(token, id, signal);
      const { blockedSenders } = actions.read();
      if (isSenderBlocked(getSenderAddress(message), blockedSenders)) {
        return null;
      }
      let foundCount = 0;

      for (const attachment of getMessageAttachments(message, account)) {
        const isKnown = actions
          .read()
          .attachments.some(({ key }) => key === attachment.key);
        if (isKnown) continue;

        const verdict = await getVerdict(attachment, () =>
          downloadAttachment(token, attachment, { message, signal }),
        );
        signal.throwIfAborted();
        actions.addAttachment({ ...attachment, verdict });
        if (verdict !== 'not_invoice') foundCount++;
      }
      return foundCount;
    };

    controllerRef.current?.abort();
    controllerRef.current = controller;
    setProgress({ total: null, read: 0 });

    try {
      const ids = await fetchMessageIds(
        token,
        buildSearchQuery(sinceDate),
        signal,
      );
      signal.throwIfAborted();
      const readMessages = new Set(actions.read().readMessages);
      const newIds = ids.filter(
        (id) => !readMessages.has(getMessageKey(account, id)),
      );
      actions.startBatch();
      let foundCount = 0;

      for (const [index, id] of newIds.entries()) {
        setProgress({ total: newIds.length, read: index });
        try {
          const count = await readMessage(id);
          // Not marked as read, to be found again once the sender is unblocked.
          if (count === null) continue;
          foundCount += count;
        } catch (error) {
          // The email was deleted meanwhile.
          const isDeleted =
            error instanceof GmailApiError && error.status === 404;
          if (!isDeleted) throw error;
        }
        actions.addReadMessage(getMessageKey(account, id));
      }
      actions.finishBatch();
      return foundCount;
    } catch (error) {
      if (signal.aborted) return null;
      throw error;
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setProgress(null);
      }
    }
  };

  return { fetchInvoices, stop, progress };
}
