import { useCallback, useEffect, useMemo, useState } from 'react';
import { EMPTY_STATE, getMessageKey } from './utils';
import type {
  AttachmentDecision,
  FetchedAttachment,
  GmailInvoicesState,
} from './utils';
import { useAuthOrganizationId } from '@/hooks/state/authentication';

const readState = (storageKey: string): GmailInvoicesState => {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
    return { ...EMPTY_STATE, ...stored };
  } catch {
    return EMPTY_STATE;
  }
};

/**
 * Keeps the list of the fetched attachments in this browser, there is no server
 * storage for it. Each organization has its own.
 */
export function useGmailInvoicesState() {
  const organizationId = useAuthOrganizationId();
  const storageKey = `bigcapital:gmail-invoices:${organizationId}`;
  const [state, setState] = useState(() => readState(storageKey));

  useEffect(() => {
    setState(readState(storageKey));

    // Follows what the other tabs save.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) setState(readState(storageKey));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storageKey]);

  const update = useCallback(
    (updater: (current: GmailInvoicesState) => Partial<GmailInvoicesState>) => {
      // Read again to not drop what another tab has saved meanwhile.
      const current = readState(storageKey);
      const next = { ...current, ...updater(current) };

      localStorage.setItem(storageKey, JSON.stringify(next));
      setState(next);
    },
    [storageKey],
  );

  const actions = useMemo(
    () => ({
      read: () => readState(storageKey),

      /** Starts a new fetch, or continues the last one if it was stopped. */
      startBatch: () =>
        update(({ batch, isBatchFinished }) => ({
          batch: isBatchFinished ? Date.now() : batch,
          isBatchFinished: false,
        })),

      finishBatch: () => update(() => ({ isBatchFinished: true })),

      addAttachment: (
        attachment: Omit<FetchedAttachment, 'batch' | 'decision'>,
      ) =>
        update(({ attachments, batch }) =>
          attachments.some(({ key }) => key === attachment.key)
            ? {}
            : {
                attachments: [
                  ...attachments,
                  { ...attachment, batch, decision: null },
                ],
              },
        ),

      addReadMessage: (messageKey: string) =>
        update(({ readMessages }) => ({
          readMessages: [...readMessages, messageKey],
        })),

      decide: (key: string, decision: AttachmentDecision) =>
        update(({ attachments }) => ({
          attachments: attachments.map((attachment) =>
            attachment.key === key ? { ...attachment, decision } : attachment,
          ),
        })),

      blockSender: (rule: string) =>
        update(({ blockedSenders }) => ({
          blockedSenders: [...new Set([...blockedSenders, rule])].sort(),
        })),

      unblockSender: (rule: string) =>
        update(({ blockedSenders }) => ({
          blockedSenders: blockedSenders.filter((blocked) => blocked !== rule),
        })),

      /** Completes the attachments that were fetched without the address. */
      setSenderAddress: (messageKey: string, senderAddress: string) =>
        update(({ attachments }) => ({
          attachments: attachments.map((attachment) =>
            getMessageKey(attachment.account, attachment.messageId) ===
            messageKey
              ? { ...attachment, senderAddress }
              : attachment,
          ),
        })),
    }),
    [storageKey, update],
  );

  return { state, actions };
}

export type GmailInvoicesActions = ReturnType<
  typeof useGmailInvoicesState
>['actions'];
