import * as moment from 'moment';

export interface DuplicateCandidate {
  id: number;
  date: Date | string;
  amount: number | string;
  description?: string | null;
}

/** Builds the key two feed lines share when they look like the same bank line. */
export const duplicateKey = (transaction: DuplicateCandidate): string =>
  [
    moment(transaction.date).format('YYYY-MM-DD'),
    Number(transaction.amount).toFixed(4),
    (transaction.description ?? '').trim().replace(/\s+/g, ' ').toLowerCase(),
  ].join('|');

/**
 * Maps each given transaction id to the earliest imported transaction with the
 * same date, amount and description, so only the later copies are flagged.
 * @param {DuplicateCandidate[]} transactions - Transactions to check.
 * @param {DuplicateCandidate[]} candidates - Transactions of the same account to compare with.
 */
export function findDuplicateTransactions(
  transactions: DuplicateCandidate[],
  candidates: DuplicateCandidate[],
): Map<number, number> {
  const firstIdByKey = new Map<string, number>();

  for (const candidate of candidates) {
    const key = duplicateKey(candidate);
    const firstId = firstIdByKey.get(key);
    if (firstId == null || candidate.id < firstId) {
      firstIdByKey.set(key, candidate.id);
    }
  }
  const duplicates = new Map<number, number>();

  for (const transaction of transactions) {
    const firstId = firstIdByKey.get(duplicateKey(transaction));
    if (firstId != null && firstId < transaction.id) {
      duplicates.set(transaction.id, firstId);
    }
  }
  return duplicates;
}
