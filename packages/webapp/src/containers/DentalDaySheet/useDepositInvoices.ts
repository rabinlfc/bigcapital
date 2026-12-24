import { fetchSaleInvoices } from '@bigcapital/sdk-ts';
import moment from 'moment';
import { DEPOSIT_ACCOUNT_CODE, DEPOSIT_CHANNELS } from './depositChannels';
import {
  DATE_FORMAT,
  cleanDayAmounts,
  findDuplicateInvoice,
  getDepositReference,
  getInvoiceAmount,
  getNextInvoiceNo,
  toDepositInvoices,
} from './utils';
import type { DayAmounts } from './utils';
import type {
  CreateSaleInvoiceBody,
  GetSaleInvoicesQuery,
} from '@bigcapital/sdk-ts';
import {
  useAccounts,
  useCreateInvoice,
  useCustomers,
  useGetSaleInvoiceState,
  useInvoices,
} from '@/hooks/query';
import { useApiFetcher } from '@/hooks/useRequest';
import { transformTableStateToQuery } from '@/utils';

const MAX_RECORDS = 1000;

/** Query of the invoices dated within the given days, both included. */
const getInvoicesQuery = (fromDate: string, toDate: string) =>
  transformTableStateToQuery({
    pageIndex: 0,
    pageSize: MAX_RECORDS,
    sortBy: [{ id: 'invoice_no', desc: false }],
    filterRoles: [
      {
        fieldKey: 'invoice_date',
        comparator: 'after',
        condition: 'and',
        value: moment(fromDate, DATE_FORMAT)
          .subtract(1, 'day')
          .format(DATE_FORMAT),
      },
      {
        fieldKey: 'invoice_date',
        comparator: 'before',
        condition: 'and',
        value: moment(toDate, DATE_FORMAT).add(1, 'day').format(DATE_FORMAT),
      },
    ],
  }) as GetSaleInvoicesQuery;

const getLastInvoiceQuery = (prefix: string) =>
  transformTableStateToQuery({
    pageIndex: 0,
    pageSize: 1,
    sortBy: [{ id: 'invoice_no', desc: true }],
    filterRoles: [
      {
        fieldKey: 'invoice_no',
        comparator: 'starts_with',
        condition: 'and',
        value: prefix,
      },
    ],
  }) as GetSaleInvoicesQuery;

/** Deposit invoices dated within the given days, both included. */
export function useDepositInvoices(fromDate: string, toDate: string) {
  const { data, isLoading, isError } = useInvoices(
    getInvoicesQuery(fromDate, toDate),
  );
  return { invoices: toDepositInvoices(data?.data ?? []), isLoading, isError };
}

export interface CreatedInvoice {
  id: number;
  invoiceNo: string;
}

export class DuplicateDepositError extends Error {
  constructor(public invoiceNo: string) {
    super(`The deposit is already invoiced by ${invoiceNo}.`);
  }
}

/** Creates an invoice of each deposit amount of the day. */
export function useCreateDepositInvoices() {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  const { mutateAsync: createInvoice } = useCreateInvoice();
  const customers = useCustomers({ page: 1, page_size: MAX_RECORDS });
  const accounts = useAccounts();
  const { data: invoiceState } = useGetSaleInvoiceState();

  const accountId = accounts.data?.find(
    ({ code }) => code === DEPOSIT_ACCOUNT_CODE,
  )?.id;
  const getCustomerId = (customerName: string) =>
    customers.data?.data?.find(
      ({ displayName }) => displayName === customerName,
    )?.id;

  const isLoading = customers.isLoading || accounts.isLoading;

  // What the invoices can't be created without.
  const missing = isLoading
    ? []
    : [
        ...DEPOSIT_CHANNELS.map(({ customerName }) => customerName).filter(
          (customerName) => !getCustomerId(customerName),
        ),
        ...(accountId ? [] : [`#${DEPOSIT_ACCOUNT_CODE}`]),
      ];

  /**
   * `onProgress` receives the amounts left after each created invoice, so a
   * failure in the middle doesn't invoice the previous ones again.
   */
  const createInvoices = async (
    date: string,
    dayAmounts: DayAmounts,
    onProgress: (remaining: DayAmounts) => void,
  ): Promise<CreatedInvoice[]> => {
    const created: CreatedInvoice[] = [];
    let remaining = cleanDayAmounts(dayAmounts);

    // Always check the recent invoices, not the ones loaded with the page.
    const { data: records } = await fetchSaleInvoices(
      fetcher,
      getInvoicesQuery(date, date),
    );
    const existing = toDepositInvoices(records ?? []);
    const channels = DEPOSIT_CHANNELS.filter(({ key }) => remaining[key]);

    // Validate all the deposits before creating any invoice.
    channels.forEach(({ key }) => {
      remaining[key].forEach((amount) => {
        const duplicate = findDuplicateInvoice(existing, key, amount);
        if (duplicate) throw new DuplicateDepositError(duplicate.invoiceNo);
      });
    });

    for (const channel of channels) {
      const amounts = remaining[channel.key];
      const existingCount = existing.filter(
        ({ channelKey }) => channelKey === channel.key,
      ).length;
      const { data: lastRecords } = await fetchSaleInvoices(
        fetcher,
        getLastInvoiceQuery(channel.invoicePrefix),
      );
      let lastInvoiceNo = lastRecords?.[0]?.invoiceNo;

      for (const [index, amount] of amounts.entries()) {
        const invoiceNo = getNextInvoiceNo(
          channel.invoicePrefix,
          lastInvoiceNo,
        );
        const referenceNo = getDepositReference(
          date,
          existingCount + index,
          existingCount + amounts.length,
        );
        const { id } = await createInvoice({
          customerId: getCustomerId(channel.customerName),
          invoiceDate: date,
          dueDate: date,
          invoiceNo,
          referenceNo,
          delivered: true,
          exchangeRate: 1,
          isInclusiveTax: false,
          pdfTemplateId: invoiceState?.defaultTemplateId,
          entries: [
            {
              index: 1,
              description: `${channel.description} ${referenceNo}`,
              quantity: 1,
              rate: getInvoiceAmount(channel.key, amount),
              sellAccountId: accountId,
            },
          ],
        } as unknown as CreateSaleInvoiceBody);

        lastInvoiceNo = invoiceNo;
        created.push({ id, invoiceNo });
        remaining = cleanDayAmounts({
          ...remaining,
          [channel.key]: amounts.slice(index + 1),
        });
        onProgress(remaining);
      }
    }
    return created;
  };

  return { createInvoices, missing, isLoading };
}
