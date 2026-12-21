import { orderBy } from 'lodash';
import {
  DuplicateCandidate,
  duplicateKey,
} from '@/modules/BankingTransactions/queries/findDuplicateTransactions';

export interface FeedLine extends DuplicateCandidate {
  payee?: string | null;
  referenceNo?: string | null;
  currencyCode?: string | null;
  /** Identifies the sync or import that delivered the line. */
  batch?: string | null;
  isExcluded: boolean;
  /** Whether the line is already categorized or matched, so it must be kept. */
  isUsed: boolean;
}

/** Builds the key shared only by lines whose bank details are all the same. */
const exactKey = (line: FeedLine): string =>
  JSON.stringify([
    duplicateKey(line),
    line.payee ?? '',
    line.referenceNo ?? '',
    line.currencyCode ?? '',
  ]);

/**
 * Picks the feed lines to exclude so each bank transaction stays only once.
 *
 * The same line repeated inside one batch is what the bank reported, e.g. two
 * equal purchases on one day, so the largest number of copies in a single batch
 * is kept. Copies beyond that come from overlapping syncs or imports. Already
 * excluded copies don't count as kept, so a line never loses its last copy here.
 * @param {FeedLine[]} lines - Lines of a single bank account.
 * @returns {number[]} Ids to exclude, the latest copies first.
 */
export function findSurplusDuplicates(lines: FeedLine[]): number[] {
  const groups = new Map<string, FeedLine[]>();
  for (const line of lines) {
    const key = exactKey(line);
    const group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  const surplusIds: number[] = [];

  for (const group of groups.values()) {
    const copiesByBatch = new Map<string, number>();
    for (const { batch } of group) {
      copiesByBatch.set(batch ?? '', (copiesByBatch.get(batch ?? '') ?? 0) + 1);
    }
    const keep = Math.max(...copiesByBatch.values());
    const active = group.filter((line) => !line.isExcluded);
    const surplus = active.length - keep;
    if (surplus <= 0) continue;

    const removable = orderBy(
      active.filter((line) => !line.isUsed),
      'id',
      'desc',
    );
    surplusIds.push(...removable.slice(0, surplus).map((line) => line.id));
  }
  return surplusIds;
}
