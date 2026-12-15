import * as moment from 'moment';
import { groupBy, isEmpty, round } from 'lodash';
import { Inject, Injectable } from '@nestjs/common';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { Bill } from '@/modules/Bills/models/Bill';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { GetMatchedTransactionInvoicesTransformer } from './GetMatchedTransactionInvoicesTransformer';
import { GetMatchedTransactionBillsTransformer } from './GetMatchedTransactionBillsTransformer';
import {
  MatchedTransactionPOJO,
  PerfectMatchedTransactionPOJO,
} from '../types';

const amountKey = (amount: number) => round(Math.abs(amount), 2).toFixed(2);
const dateKey = (date: moment.MomentInput) => moment(date).format('YYYY-MM-DD');
/**
 * Inclusive start / exclusive end day bounds that cover the given transactions.
 */
const dateRange = (transactions: Array<{ date: moment.MomentInput }>) => {
  const days = transactions.map((t) => dateKey(t.date)).sort();
  return [
    days[0],
    moment(days[days.length - 1])
      .add(1, 'day')
      .format('YYYY-MM-DD'),
  ];
};
const matchKey = (amount: number, date: moment.MomentInput) =>
  `${dateKey(date)}|${amountKey(amount)}`;

@Injectable()
export class GetPerfectMatchedTransactions {
  constructor(
    private readonly transformer: TransformerInjectable,

    @Inject(SaleInvoice.name)
    private readonly saleInvoiceModel: TenantModelProxy<typeof SaleInvoice>,

    @Inject(Bill.name)
    private readonly billModel: TenantModelProxy<typeof Bill>,

    @Inject(UncategorizedBankTransaction.name)
    private readonly uncategorizedBankTransactionModel: TenantModelProxy<
      typeof UncategorizedBankTransaction
    >,
  ) {}

  /**
   * Retrieves the perfect invoice/bill match of each given uncategorized
   * transaction. A perfect match has the same amount and the same date:
   * deposits are matched to unpaid invoices, withdrawals to unpaid bills.
   * Transactions with no match, or more than one candidate (ambiguous),
   * are omitted so a one-click match never picks the wrong document.
   * @param {Array<number>} uncategorizedTransactionIds
   * @returns {Promise<Array<PerfectMatchedTransactionPOJO>>}
   */
  public async getPerfectMatches(
    uncategorizedTransactionIds: Array<number>,
  ): Promise<Array<PerfectMatchedTransactionPOJO>> {
    if (isEmpty(uncategorizedTransactionIds)) return [];

    const transactions = await this.uncategorizedBankTransactionModel()
      .query()
      .whereIn(
        'uncategorized_cashflow_transactions.id',
        uncategorizedTransactionIds,
      )
      .where('categorized', false)
      .modify('notExcluded')
      .withGraphJoined('matchedBankTransactions')
      .whereNull('matchedBankTransactions.id');

    const deposits = transactions.filter((t) => t.amount > 0);
    const withdrawals = transactions.filter((t) => t.amount < 0);

    const [invoiceMatches, billMatches] = await Promise.all([
      deposits.length > 0 ? this.getInvoiceCandidates(deposits) : [],
      withdrawals.length > 0 ? this.getBillCandidates(withdrawals) : [],
    ]);
    const invoicesByKey = groupBy(invoiceMatches, (m) =>
      matchKey(m.amount, m.date),
    );
    const billsByKey = groupBy(billMatches, (m) => matchKey(m.amount, m.date));

    return transactions.reduce((acc, transaction) => {
      const key = matchKey(transaction.amount, transaction.date);
      const candidates =
        transaction.amount > 0 ? invoicesByKey[key] : billsByKey[key];

      if (candidates?.length === 1) {
        acc.push({
          uncategorizedTransactionId: transaction.id,
          match: candidates[0],
        });
      }
      return acc;
    }, [] as Array<PerfectMatchedTransactionPOJO>);
  }

  /**
   * Unpaid, published and not matched invoices on the deposits dates.
   */
  private async getInvoiceCandidates(
    deposits: Array<UncategorizedBankTransaction>,
  ): Promise<Array<MatchedTransactionPOJO>> {
    const [fromDate, toDate] = dateRange(deposits);
    const invoices = await this.saleInvoiceModel()
      .query()
      .onBuild((q) => {
        q.withGraphJoined('matchedBankTransaction');
        q.whereNull('matchedBankTransaction.id');
        q.modify('unpaid');
        q.modify('published');
        q.where('invoiceDate', '>=', fromDate);
        q.where('invoiceDate', '<', toDate);
      });
    const matches: Array<MatchedTransactionPOJO> =
      await this.transformer.transform(
        invoices,
        new GetMatchedTransactionInvoicesTransformer(),
      );
    return matches.filter((m) => m.amount > 0);
  }

  /**
   * Unpaid, published and not matched bills on the withdrawals dates.
   * The bill amount must equal its due amount since matching validates
   * against the former and the created payment pays the latter.
   */
  private async getBillCandidates(
    withdrawals: Array<UncategorizedBankTransaction>,
  ): Promise<Array<MatchedTransactionPOJO>> {
    const [fromDate, toDate] = dateRange(withdrawals);
    const bills = await this.billModel()
      .query()
      .onBuild((q) => {
        q.withGraphJoined('matchedBankTransaction');
        q.whereNull('matchedBankTransaction.id');
        q.modify('unpaid');
        q.modify('published');
        q.where('billDate', '>=', fromDate);
        q.where('billDate', '<', toDate);
      });
    const fullyDueBills = bills.filter(
      (bill) =>
        bill.amount > 0 && amountKey(bill.amount) === amountKey(bill.dueAmount),
    );
    return this.transformer.transform(
      fullyDueBills,
      new GetMatchedTransactionBillsTransformer(),
    );
  }
}
