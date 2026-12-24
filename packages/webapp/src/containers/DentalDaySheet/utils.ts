import moment from 'moment';
import { DEPOSIT_CHANNELS } from './depositChannels';

export const DATE_FORMAT = 'YYYY-MM-DD';

/** Entered amounts of a day by the channel key, a channel may have many. */
export type DayAmounts = Record<string, string[]>;

/** Entered amounts that aren't invoiced yet by the date. */
export type DaySheets = Record<string, DayAmounts>;

export interface DepositInvoice {
  id: number;
  invoiceNo: string;
  date: string;
  channelKey: string;
  total: number;
}

const toCents = (amount: string | number) => Math.round(Number(amount) * 100);

export const isFilledAmount = (amount: string) => toCents(amount) > 0;

const getFeeBasisPoints = (channelKey: string) =>
  DEPOSIT_CHANNELS.find(({ key }) => key === channelKey)?.feeBasisPoints ?? 0;

const toInvoiceCents = (channelKey: string, amount: string) =>
  Math.round(
    (toCents(amount) * (10000 - getFeeBasisPoints(channelKey))) / 10000,
  );

/** The amount to invoice, the entered one without the fee of the channel. */
export const getInvoiceAmount = (channelKey: string, amount: string): number =>
  toInvoiceCents(channelKey, amount) / 100;

/** Drops the blank and zero amounts, and the channels left without any. */
export function cleanDayAmounts(amounts: DayAmounts): DayAmounts {
  return Object.fromEntries(
    Object.entries(amounts)
      .map(([key, values]) => [key, values.filter(isFilledAmount)] as const)
      .filter(([, values]) => values.length > 0),
  );
}

/** Sums the amounts to invoice. */
export function sumDayAmounts(amounts: DayAmounts = {}): number {
  const cents = Object.entries(amounts).flatMap(([key, values]) =>
    values.map((amount) => toInvoiceCents(key, amount)),
  );
  return cents.reduce((sum, value) => sum + (value || 0), 0) / 100;
}

export function sumInvoices(invoices: DepositInvoice[]): number {
  return (
    invoices.reduce((sum, invoice) => sum + toCents(invoice.total), 0) / 100
  );
}

export interface ChannelTotals {
  key: string;
  label: string;
  invoiced: number;
  pending: number;
}

/** Totals of a day by the channel, the channels without deposits are left out. */
export function getChannelTotals(
  invoices: DepositInvoice[],
  amounts: DayAmounts = {},
): ChannelTotals[] {
  return DEPOSIT_CHANNELS.map(({ key, label }) => ({
    key,
    label,
    invoiced: sumInvoices(
      invoices.filter(({ channelKey }) => channelKey === key),
    ),
    pending: sumDayAmounts({ [key]: amounts[key] ?? [] }),
  })).filter(({ invoiced, pending }) => invoiced > 0 || pending > 0);
}

/**
 * Finds the invoice that already records the same deposit. The older invoices
 * have the entered amount, from before the fee was deducted.
 */
export function findDuplicateInvoice(
  invoices: DepositInvoice[],
  channelKey: string,
  amount: string,
): DepositInvoice | undefined {
  return invoices.find(
    (invoice) =>
      invoice.channelKey === channelKey &&
      [toInvoiceCents(channelKey, amount), toCents(amount)].includes(
        toCents(invoice.total),
      ),
  );
}

/** e.g. `DD-00167` to `DD-00168`, the first number is `DD-00001`. */
export function getNextInvoiceNo(prefix: string, lastInvoiceNo?: string) {
  const digits = lastInvoiceNo?.slice(prefix.length) ?? '';
  const number = /^\d+$/.test(digits) ? Number(digits) + 1 : 1;

  return `${prefix}${String(number).padStart(Math.max(digits.length, 5), '0')}`;
}

/**
 * Deposit reference, e.g. `261217`. Numbered once the channel has more than one
 * deposit in the day, e.g. `261217-2`.
 */
export function getDepositReference(
  date: string,
  index: number,
  count: number,
): string {
  const reference = moment(date, DATE_FORMAT).format('YYMMDD');
  return count > 1 ? `${reference}-${index + 1}` : reference;
}

/** The weeks of the month, padded with the days of the months around. */
export function getCalendarWeeks(month: string): string[][] {
  const day = moment(month, DATE_FORMAT).startOf('month').startOf('week');
  const end = moment(month, DATE_FORMAT).endOf('month').endOf('week');
  const weeks: string[][] = [];

  while (day.isBefore(end)) {
    weeks.push(
      Array.from({ length: 7 }, () => {
        const date = day.format(DATE_FORMAT);
        day.add(1, 'day');
        return date;
      }),
    );
  }
  return weeks;
}

interface InvoiceRecord {
  id: number;
  invoiceNo?: string;
  invoiceDate?: string;
  total?: number;
  customer?: { displayName?: string };
}

/** Picks the deposit invoices, the ones of the other customers are left out. */
export function toDepositInvoices(records: InvoiceRecord[]): DepositInvoice[] {
  return records.flatMap((record) => {
    const channel = DEPOSIT_CHANNELS.find(
      ({ customerName }) => customerName === record.customer?.displayName,
    );
    if (!channel) return [];
    return [
      {
        id: record.id,
        invoiceNo: record.invoiceNo ?? '',
        date: moment(record.invoiceDate).format(DATE_FORMAT),
        channelKey: channel.key,
        total: Number(record.total ?? 0),
      },
    ];
  });
}
