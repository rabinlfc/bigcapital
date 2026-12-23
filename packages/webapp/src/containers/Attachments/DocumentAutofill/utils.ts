import { isEqual, pickBy, sumBy } from 'lodash';
import type { AttachmentFormValue } from '../utils';
import type { DocumentPrefill } from '@/hooks/query/ai-assistant';
import {
  ensureEntriesHaveEmptyLine,
  isItemOrDescriptionEntry,
  updateItemsEntriesTotal,
} from '@/containers/Entries/utils';
import {
  orderingLinesIndexes,
  toSafeNumber,
  transformToCamelCase,
} from '@/utils';

/** The file types the server reads. */
const READABLE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];

/**
 * Retrieves the keys of the uploaded attachments that can be read.
 */
export function getReadableAttachments(
  attachments: unknown[],
): AttachmentFormValue[] {
  // The uploader stores the attachments in snake case.
  const files = transformToCamelCase(attachments) as Array<
    AttachmentFormValue & { loading?: boolean }
  >;
  return files.filter(
    ({ loading, mimeType }) =>
      !loading && READABLE_MIME_TYPES.includes(mimeType),
  );
}

/**
 * Picks the read values of the fields the user hasn't changed.
 */
export function pickUntouchedFields<T extends object>(
  readValues: Partial<T>,
  values: T,
  initialValues: T,
): Partial<T> {
  return pickBy(readValues, (value, name) => {
    const key = name as keyof T;
    return (
      value !== null &&
      value !== undefined &&
      isEqual(values[key], initialValues[key])
    );
  }) as Partial<T>;
}

interface AutofillEntry {
  itemId: string | number;
  description: string;
  quantity: string | number;
  rate: string | number;
}

/**
 * Transforms the read lines to form entries. Returns null if there are no lines
 * or the form already has some.
 */
export function transformLinesToEntries<T extends AutofillEntry>(
  lines: DocumentPrefill['lines'],
  currentEntries: T[],
  defaultEntry: T,
  accountField: keyof T,
  allowedAccountsIds?: number[],
): T[] | null {
  const hasEntries = currentEntries.some(
    (entry) => isItemOrDescriptionEntry(entry) || toSafeNumber(entry.rate) > 0,
  );
  if (hasEntries || lines.length === 0) return null;

  const entries = lines.map(({ accountId, description, quantity, rate }) => {
    const isAllowed =
      accountId !== null &&
      (!allowedAccountsIds || allowedAccountsIds.includes(accountId));

    return {
      ...defaultEntry,
      description,
      quantity,
      rate,
      [accountField]: isAllowed ? accountId : '',
    };
  });
  return orderingLinesIndexes(
    ensureEntriesHaveEmptyLine<T>(defaultEntry)(
      updateItemsEntriesTotal(entries) as T[],
    ),
  );
}

/**
 * Whether the lines don't add up to the total of the document, e.g. because of
 * taxes or discounts.
 */
export function isTotalDifferent({ total, lines }: DocumentPrefill): boolean {
  const linesTotal = sumBy(lines, ({ quantity, rate }) => quantity * rate);

  return total !== null && Math.abs(linesTotal - total) >= 0.01;
}
