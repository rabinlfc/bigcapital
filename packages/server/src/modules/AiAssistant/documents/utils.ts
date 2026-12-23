import * as moment from 'moment';
import { countBy, maxBy, round, uniqBy } from 'lodash';
import {
  AccountHistoryEntry,
  ContactCandidate,
  DocumentPrefillLine,
  ExtractedDocument,
} from './DocumentExtraction.types';

const DATE_FORMAT = 'YYYY-MM-DD';
const MAX_NUMBER_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_PAYMENT_TERMS_DAYS = 365;

// The precision of the `items_entries` columns.
const RATE_PRECISION = 5;
const QUANTITY_PRECISION = 3;

const COMPANY_SUFFIXES = new Set(
  'the inc incorporated llc llp lp ltd limited co corp corporation company plc pllc pc gmbh ab sa'.split(
    ' ',
  ),
);

const normalizeText = (value?: string | null): string =>
  (value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const getNameTokens = (name?: string | null): string[] => {
  const tokens = normalizeText(name).split(' ').filter(Boolean);
  const significant = tokens.filter((token) => !COMPANY_SUFFIXES.has(token));

  return significant.length > 0 ? significant : tokens;
};

/**
 * Whether one name starts with the other, e.g. "Acme Dental" and "Acme Dental
 * Supplies". A single short word is too weak to tell two companies apart.
 */
const isNamePrefix = (a: string[], b: string[]): boolean => {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];

  return (
    short.join('').length >= 4 && short.every((token, i) => token === long[i])
  );
};

/**
 * Finds the contact the document names. Returns null if none or more than one
 * contact matches, a missing contact is easier to notice than a wrong one.
 */
export function matchContact(
  document: Pick<ExtractedDocument, 'contactName' | 'contactEmail'>,
  contacts: ContactCandidate[],
): ContactCandidate | null {
  const tokens = getNameTokens(document.contactName);
  const email = document.contactEmail?.trim().toLowerCase();

  const someName = (
    contact: ContactCandidate,
    predicate: (nameTokens: string[]) => boolean,
  ) =>
    [contact.displayName, contact.companyName]
      .map(getNameTokens)
      .some((nameTokens) => nameTokens.length > 0 && predicate(nameTokens));

  // Ordered from the strongest evidence to the weakest.
  const rules: Array<(contact: ContactCandidate) => boolean> = [
    (contact) =>
      tokens.length > 0 &&
      someName(contact, (name) => name.join('') === tokens.join('')),
    (contact) => !!email && contact.email?.trim().toLowerCase() === email,
    (contact) =>
      tokens.length > 0 &&
      someName(contact, (name) => isNamePrefix(name, tokens)),
  ];
  for (const rule of rules) {
    const matches = uniqBy(contacts.filter(rule), 'id');

    if (matches.length === 1) return matches[0];
    if (matches.length > 1) return null;
  }
  return null;
}

/**
 * Predicts the account of a line. The past transactions of the contact win over
 * the suggestion of the model.
 */
export function predictAccountId(
  description: string,
  suggestedId: number | null,
  history: AccountHistoryEntry[],
  allowedIds: Set<number>,
): number | null {
  const suggestion =
    suggestedId !== null && allowedIds.has(suggestedId) ? suggestedId : null;
  const usable = history.filter(({ accountId }) => allowedIds.has(accountId));

  if (usable.length === 0) return suggestion;

  const text = normalizeText(description);
  const sameLine = usable.find(
    (entry) => !!text && normalizeText(entry.description) === text,
  );
  if (sameLine) return sameLine.accountId;

  // The suggestion picks among the accounts the contact is already posted to.
  if (usable.some(({ accountId }) => accountId === suggestion)) {
    return suggestion;
  }
  const counts = countBy(usable, 'accountId');

  return maxBy(usable, ({ accountId }) => counts[accountId])!.accountId;
}

/**
 * Normalizes the quantity and rate, so they multiply to the printed amount.
 */
function normalizeLineAmounts(
  line: Pick<
    ExtractedDocument['lines'][number],
    'quantity' | 'rate' | 'amount'
  >,
): { quantity: number; rate: number } | null {
  const quantity =
    line.quantity && line.quantity > 0
      ? round(line.quantity, QUANTITY_PRECISION) || 1
      : 1;
  const amount = line.amount ?? (line.rate ?? 0) * quantity;

  // Taxes and discounts aren't lines, the form warns if the total is different.
  if (!(amount > 0)) return null;

  const matchesAmount = (rate: number) =>
    Math.abs(quantity * rate - amount) < 0.005;

  const rate = [line.rate, amount / quantity]
    .map((value) => round(value ?? 0, RATE_PRECISION))
    .find(matchesAmount);

  return rate !== undefined
    ? { quantity, rate }
    : { quantity: 1, rate: round(amount, RATE_PRECISION) };
}

/**
 * Normalizes the lines, falls back to one line of the whole amount if the
 * document doesn't itemize its charges.
 */
export function normalizeLines(
  document: Pick<
    ExtractedDocument,
    'lines' | 'summary' | 'subtotal' | 'total' | 'documentNumber'
  >,
  predictAccount: (
    description: string,
    suggestedId: number | null,
  ) => number | null,
): DocumentPrefillLine[] {
  const fallbackDescription =
    document.summary?.trim() || document.documentNumber?.trim() || '-';

  const toPrefillLines = (lines: ExtractedDocument['lines']) =>
    lines.flatMap((line) => {
      const amounts = normalizeLineAmounts(line);
      if (!amounts) return [];

      const description = (
        line.description.trim() || fallbackDescription
      ).slice(0, MAX_DESCRIPTION_LENGTH);

      return [
        {
          description,
          ...amounts,
          accountId: predictAccount(description, line.accountId),
        },
      ];
    });

  const lines = toPrefillLines(document.lines);
  if (lines.length > 0) return lines;

  return toPrefillLines([
    {
      description: fallbackDescription,
      quantity: 1,
      rate: null,
      amount: document.subtotal ?? document.total,
      accountId: document.lines[0]?.accountId ?? null,
    },
  ]);
}

const parseDate = (value: string | null): moment.Moment | null => {
  const date = moment(value ?? '', DATE_FORMAT, true);
  return date.isValid() ? date : null;
};

/**
 * Normalizes the dates. The due date is predicted from the payment terms if it
 * isn't printed, and is the issue date if there are no terms either.
 */
export function normalizeDates(
  document: Pick<
    ExtractedDocument,
    'issueDate' | 'dueDate' | 'paymentTermsDays'
  >,
): { issueDate: string | null; dueDate: string | null } {
  const issueDate = parseDate(document.issueDate);
  const printedDueDate = parseDate(document.dueDate);
  const terms = Math.round(document.paymentTermsDays ?? 0);
  const termsDays = terms > 0 && terms <= MAX_PAYMENT_TERMS_DAYS ? terms : 0;

  // The forms reject a due date before the issue date.
  const isPrintedUsable =
    printedDueDate && !(issueDate && printedDueDate.isBefore(issueDate));

  const dueDate = isPrintedUsable
    ? printedDueDate
    : (issueDate?.clone().add(termsDays, 'days') ?? null);

  return {
    issueDate: issueDate?.format(DATE_FORMAT) ?? null,
    dueDate: dueDate?.format(DATE_FORMAT) ?? null,
  };
}

/** Normalizes the document and reference numbers. */
export const normalizeNumber = (value: string | null): string | null =>
  value?.trim().slice(0, MAX_NUMBER_LENGTH) || null;
