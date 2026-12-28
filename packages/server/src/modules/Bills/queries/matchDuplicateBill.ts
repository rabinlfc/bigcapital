import * as moment from 'moment';

export const DUPLICATE_BILL_FIELDS = [
  'billNumber',
  'referenceNo',
  'billDate',
  'amount',
] as const;

export type DuplicateBillField = (typeof DUPLICATE_BILL_FIELDS)[number];

export interface ComparableBill {
  billNumber?: string | null;
  referenceNo?: string | null;
  billDate?: string | Date | null;
  amount?: number | null;
}

/**
 * Lists the fields that make two bills of one vendor look like the same bill, or none.
 *
 * The bill number is enough, because a vendor doesn't reuse it. The other fields repeat
 * on recurring bills and partial deliveries, so two of them have to agree.
 */
export function matchDuplicateBill(
  bill: ComparableBill,
  other: ComparableBill,
): DuplicateBillField[] {
  const matches = DUPLICATE_BILL_FIELDS.filter((field) => {
    const value = normalizers[field](bill);
    return !!value && value === normalizers[field](other);
  });
  return matches.includes('billNumber') || matches.length > 1 ? matches : [];
}

/** Bring each field to a form that stays the same however the bill was typed in. */
const normalizers: Record<
  DuplicateBillField,
  (bill: ComparableBill) => string | number
> = {
  billNumber: ({ billNumber }) => normalizeNumber(billNumber),
  referenceNo: ({ referenceNo }) => normalizeNumber(referenceNo),
  billDate: ({ billDate }) =>
    billDate ? moment(billDate).format('YYYY-MM-DD') : '',
  amount: ({ amount }) => Math.round((amount ?? 0) * 100),
};

/**
 * Drops the case, separators and leading zeros of a document number.
 */
function normalizeNumber(number?: string | null): string {
  return (number ?? '')
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/^0+/, '');
}
