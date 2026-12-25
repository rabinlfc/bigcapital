import moment from 'moment';

export const DATE_FORMAT = 'YYYY-MM-DD';

/** The server accepts files up to this size to classify. */
export const MAX_CLASSIFIED_SIZE = 20 * 1024 ** 2;

// The smaller images are the logos and icons of the email signatures.
const MIN_IMAGE_SIZE = 20 * 1024;

const MIME_TYPE_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export interface GmailMessagePart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: Array<{ name: string; value: string }>;
  body?: { attachmentId?: string; size?: number; data?: string };
  parts?: GmailMessagePart[];
}

export interface GmailMessage {
  id: string;
  /** Milliseconds since the epoch. */
  internalDate: string;
  payload?: GmailMessagePart;
}

/** What the local AI says of the attachment, unchecked if it can't read it. */
export type AttachmentVerdict = 'invoice' | 'not_invoice' | 'unchecked';

export type AttachmentDecision = 'saved' | 'discarded';

/** A fetched attachment. Only this is kept in the browser, not its file. */
export interface FetchedAttachment {
  key: string;
  account: string;
  messageId: string;
  partId: string;
  name: string;
  mimeType: string;
  size: number;
  subject: string;
  sender: string;
  /** Missing for the ones fetched before the senders could be blocked. */
  senderAddress?: string;
  /** Milliseconds since the epoch. */
  date: number;
  verdict: AttachmentVerdict;
  decision: AttachmentDecision | null;
  /** The fetch that has found it. */
  batch: number;
}

export interface GmailInvoicesState {
  /** The last fetch, the board shows only the attachments of it. */
  batch: number;
  /** An unfinished fetch is continued by the next one. */
  isBatchFinished: boolean;
  /** Keys of the emails that don't have to be read again. */
  readMessages: string[];
  attachments: FetchedAttachment[];
  /** Email addresses and domains whose emails are always left out. */
  blockedSenders: string[];
}

export const EMPTY_STATE: GmailInvoicesState = {
  batch: 0,
  isBatchFinished: true,
  readMessages: [],
  attachments: [],
  blockedSenders: [],
};

/** The message ids are unique in a mailbox only. */
export const getMessageKey = (account: string, messageId: string): string =>
  `${account}:${messageId}`;

/** The Gmail search of the emails since the start of the given day. */
export const buildSearchQuery = (sinceDate: string): string => {
  const since = moment(sinceDate, DATE_FORMAT, true).startOf('day').unix();
  const names = Object.keys(MIME_TYPE_BY_EXTENSION)
    .map((extension) => `filename:${extension}`)
    .join(' ');

  // Gmail reads a date in its own time zone, the seconds are exact.
  return `has:attachment after:${since - 1} {${names}}`;
};

/** Gmail encodes the files in the URL safe variant of Base64. */
export const decodeBase64Url = (data: string): Uint8Array => {
  const binary = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const getHeader = (message: GmailMessage, name: string): string =>
  message.payload?.headers?.find(
    (header) => header.name.toLowerCase() === name.toLowerCase(),
  )?.value ?? '';

/** The name of the sender, or the address if there is no name. */
export const getSenderName = (from: string): string => {
  const [, name] = from.match(/^\s*"?(.*?)"?\s*<[^>]*>\s*$/) ?? [];
  return name || from.replace(/[<>]/g, '').trim();
};

/** The address of the sender in lower case, without the name. */
const parseAddress = (from: string): string =>
  (from.match(/<([^<>]*)>\s*$/)?.[1] ?? from).trim().toLowerCase();

export const getSenderAddress = (message: GmailMessage): string =>
  parseAddress(getHeader(message, 'From'));

/**
 * Reads an address or a domain typed by the user, e.g. `news@acme.com`,
 * `acme.com` or `@acme.com`. Retrieves null if it's neither.
 */
export const parseBlockedSender = (value: string): string | null => {
  const rule = parseAddress(value).replace(/^@/, '');
  return /^([^\s@<>,;]+@)?[^\s@<>,;.]+(\.[^\s@<>,;.]+)+$/.test(rule)
    ? rule
    : null;
};

/** A blocked domain blocks its subdomains too. */
export const isSenderBlocked = (
  address: string | undefined,
  blockedSenders: string[],
): boolean => {
  if (!address) return false;
  const domain = address.slice(address.lastIndexOf('@') + 1);

  return blockedSenders.some((rule) =>
    rule.includes('@')
      ? rule === address
      : domain === rule || domain.endsWith(`.${rule}`),
  );
};

/** Flattens the nested parts of the email. */
export const flattenParts = (part?: GmailMessagePart): GmailMessagePart[] =>
  part ? [part, ...(part.parts ?? []).flatMap(flattenParts)] : [];

/**
 * Lists the PDFs and images attached to the email. The type is taken from the
 * extension, many emails send their PDFs as a generic binary file.
 */
export const getMessageAttachments = (
  message: GmailMessage,
  account: string,
): Array<Omit<FetchedAttachment, 'verdict' | 'decision' | 'batch'>> =>
  flattenParts(message.payload).flatMap((part) => {
    const name = part.filename ?? '';
    const extension = name.split('.').pop()?.toLowerCase() ?? '';
    const mimeType = MIME_TYPE_BY_EXTENSION[extension];
    const size = part.body?.size ?? 0;
    const isIcon = mimeType?.startsWith('image/') && size < MIN_IMAGE_SIZE;

    if (!mimeType || size === 0 || isIcon) return [];

    const partId = part.partId ?? '';
    return [
      {
        key: `${getMessageKey(account, message.id)}:${partId}`,
        account,
        messageId: message.id,
        partId,
        name,
        mimeType,
        size,
        subject: getHeader(message, 'Subject'),
        sender: getSenderName(getHeader(message, 'From')),
        senderAddress: getSenderAddress(message),
        date: Number(message.internalDate),
      },
    ];
  });

/**
 * Splits the attachments to the ones waiting on the board, and the ones that
 * were already fetched: found by an earlier fetch, decided, or not an invoice.
 * Those of the blocked senders are left out, unless they were saved.
 */
export const splitAttachments = ({
  attachments,
  batch,
  blockedSenders,
}: Pick<GmailInvoicesState, 'attachments' | 'batch' | 'blockedSenders'>) => {
  const sorted = attachments
    .filter(
      ({ decision, senderAddress }) =>
        decision === 'saved' || !isSenderBlocked(senderAddress, blockedSenders),
    )
    .sort((a, b) => b.date - a.date);
  const isOnBoard = (attachment: FetchedAttachment) =>
    attachment.batch === batch &&
    !attachment.decision &&
    attachment.verdict !== 'not_invoice';

  return {
    board: sorted.filter(isOnBoard),
    fetched: sorted.filter((attachment) => !isOnBoard(attachment)),
  };
};
