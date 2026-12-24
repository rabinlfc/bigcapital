import { groupBy, maxBy, round, sumBy, uniqBy } from 'lodash';
import {
  defaultBillEntry,
  type BillFormEntry,
  type BillFormValues,
} from './utils';
import {
  assignEntriesTaxAmount,
  ensureEntriesHaveEmptyLine,
  updateItemsEntriesTotal,
} from '@/containers/Entries/utils';
import { TaxType } from '@/interfaces/TaxRates';
import { isBlank, orderingLinesIndexes, toSafeNumber } from '@/utils';

// The precision of the rate the server stores.
const RATE_PRECISION = 5;

/** The form values that merging changes, kept to unmerge the lines. */
export type UnmergedBillValues = Pick<
  BillFormValues,
  'entries' | 'discount' | 'adjustment'
>;

/**
 * Retrieves the lines without the empty ones.
 */
export const getFilledEntries = (entries: BillFormEntry[]): BillFormEntry[] =>
  entries.filter(
    (entry) =>
      !isBlank(entry.itemId) ||
      !!entry.description?.trim() ||
      toSafeNumber(entry.rate) !== 0,
  );

const toFormEntries = (entries: BillFormEntry[]): BillFormEntry[] =>
  orderingLinesIndexes(
    ensureEntriesHaveEmptyLine<BillFormEntry>(defaultBillEntry)(entries),
  );

/**
 * Retrieves the account most of the amount is posted to.
 */
const getMainAccountId = (entries: BillFormEntry[]) => {
  const groups = groupBy(
    entries.filter(({ costAccountId }) => !isBlank(costAccountId)),
    'costAccountId',
  );
  const main = maxBy(Object.values(groups), (group) => sumBy(group, 'amount'));

  return main?.[0].costAccountId ?? '';
};

/**
 * Merges all the lines of the bill into one line.
 * @param {UnmergedBillValues} values
 * @param {string} description - The description of the merged line.
 * @param {number | null} documentTotal - The total printed on the document. The
 * bill gets this total, or keeps the total of its lines without it.
 */
export function mergeBillEntries(
  values: UnmergedBillValues & Pick<BillFormValues, 'inclusiveExclusiveTax'>,
  description: string,
  documentTotal: number | null,
): UnmergedBillValues {
  const isInclusiveTax = values.inclusiveExclusiveTax === TaxType.Inclusive;
  const entries = assignEntriesTaxAmount(
    isInclusiveTax,
    updateItemsEntriesTotal(getFilledEntries(values.entries)),
  );
  // One line has one tax rate. The tax of different rates becomes a part of the
  // amount instead.
  const isSameTax =
    uniqBy(entries, (entry) => entry.taxRateId || '').length < 2;
  const { taxRateId, taxRate } = isSameTax ? entries[0] : defaultBillEntry;

  const useDocumentTotal = documentTotal !== null && documentTotal > 0;
  const addedTaxRate = isInclusiveTax ? 0 : toSafeNumber(taxRate);

  const linesAmount =
    sumBy(entries, 'amount') +
    (isSameTax || isInclusiveTax ? 0 : sumBy(entries, 'taxAmount'));

  const rate = useDocumentTotal
    ? documentTotal / (1 + addedTaxRate / 100)
    : linesAmount;

  const merged: BillFormEntry = {
    ...defaultBillEntry,
    description,
    quantity: 1,
    rate: round(rate, RATE_PRECISION),
    costAccountId: getMainAccountId(entries),
    taxRateId,
    taxRate,
    landedCost: entries.every(({ landedCost }) => landedCost),
    landedCostDisabled: entries.every((entry) => entry.landedCostDisabled),
  };
  return {
    entries: toFormEntries(
      assignEntriesTaxAmount(isInclusiveTax, updateItemsEntriesTotal([merged])),
    ),
    // The printed total already includes the discounts and adjustments.
    discount: useDocumentTotal ? '' : values.discount,
    adjustment: useDocumentTotal ? '' : values.adjustment,
  };
}

/**
 * Brings back the lines there were before merging, with the ones added after.
 */
export function unmergeBillEntries(
  unmerged: UnmergedBillValues,
  currentEntries: BillFormEntry[],
): UnmergedBillValues {
  const added = getFilledEntries(currentEntries.slice(1));

  return {
    ...unmerged,
    entries: toFormEntries([...getFilledEntries(unmerged.entries), ...added]),
  };
}
