import { decodeBase64Url, flattenParts } from './utils';
import type { FetchedAttachment, GmailMessage } from './utils';

const API_URL = 'https://gmail.googleapis.com/gmail/v1/users/me';
const PAGE_SIZE = 500;
const MAX_RETRIES = 6;
const MAX_RETRY_DELAY_MS = 32_000;

export class GmailApiError extends Error {
  constructor(readonly status: number) {
    super(`Gmail responded with ${status}.`);
  }
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });

/** Gmail responds with 403 for its rate limits and for missing access too. */
const isRetryable = async (response: Response): Promise<boolean> =>
  response.status === 429 ||
  response.status >= 500 ||
  (response.status === 403 && /rate ?limit/i.test(await response.text()));

async function request<T>(
  token: string,
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (response.ok) return response.json();

    if (attempt >= MAX_RETRIES || !(await isRetryable(response))) {
      throw new GmailApiError(response.status);
    }
    const delay = Math.min(1000 * 2 ** attempt, MAX_RETRY_DELAY_MS);
    await wait(delay + Math.random() * 1000, signal);
  }
}

export const fetchGmailAddress = async (token: string): Promise<string> => {
  const profile = await request<{ emailAddress: string }>(token, '/profile');
  return profile.emailAddress.toLowerCase();
};

/** Lists the ids of all the emails of the search, newest first. */
export async function fetchMessageIds(
  token: string,
  query: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const ids: string[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: query,
      maxResults: String(PAGE_SIZE),
      ...(pageToken && { pageToken }),
    });
    const page = await request<{
      messages?: Array<{ id: string }>;
      nextPageToken?: string;
    }>(token, `/messages?${params}`, signal);

    ids.push(...(page.messages ?? []).map(({ id }) => id));
    pageToken = page.nextPageToken;
  } while (pageToken);

  return ids;
}

export const fetchMessage = (
  token: string,
  id: string,
  signal?: AbortSignal,
): Promise<GmailMessage> =>
  request(token, `/messages/${encodeURIComponent(id)}?format=full`, signal);

/**
 * Downloads the file of the attachment. Pass the email if it's just loaded, the
 * attachment ids of Gmail change each time the email is read.
 */
export async function downloadAttachment(
  token: string,
  attachment: Pick<
    FetchedAttachment,
    'messageId' | 'partId' | 'name' | 'mimeType'
  >,
  { message, signal }: { message?: GmailMessage; signal?: AbortSignal } = {},
): Promise<File> {
  const { messageId, partId, name, mimeType } = attachment;
  const { payload } = message ?? (await fetchMessage(token, messageId, signal));
  const body = flattenParts(payload).find(
    (part) => (part.partId ?? '') === partId,
  )?.body;

  const data = body?.attachmentId
    ? (
        await request<{ data: string }>(
          token,
          `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(body.attachmentId)}`,
          signal,
        )
      ).data
    : body?.data;

  if (!data) throw new GmailApiError(404);

  return new File([decodeBase64Url(data)], name, { type: mimeType });
}
