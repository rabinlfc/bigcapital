import * as moment from 'moment';
import { groupBy, isEmpty, round, uniq } from 'lodash';
import { Inject, Injectable } from '@nestjs/common';
import { SaleInvoice } from '@/modules/SaleInvoices/models/SaleInvoice';
import { Bill } from '@/modules/Bills/models/Bill';
import { VendorCredit } from '@/modules/VendorCredit/models/VendorCredit';
import { CreditNote } from '@/modules/CreditNotes/models/CreditNote';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { GetMatchedTransactionsByCashflow } from './GetMatchedTransactionsByCashflow';
import { GetMatchedTransactionInvoicesTransformer } from './GetMatchedTransactionInvoicesTransformer';
import { GetMatchedTransactionBillsTransformer } from './GetMatchedTransactionBillsTransformer';
import { GetMatchedTransactionVendorCreditsTransformer } from './GetMatchedTransactionVendorCreditsTransformer';
import { GetMatchedTransactionCreditNotesTransformer } from './GetMatchedTransactionCreditNotesTransformer';
import {
  MatchedTransactionPOJO,
  PerfectMatchedTransactionPOJO,
} from '../types';

/**
 * The two banks often post the sides of a transfer on different days.
 */
const TRANSFER_DAYS_TOLERANCE = 5;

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

    @Inject(VendorCredit.name)
    private readonly vendorCreditModel: TenantModelProxy<typeof VendorCredit>,

    @Inject(CreditNote.name)
    private readonly creditNoteModel: TenantModelProxy<typeof CreditNote>,

    private readonly matchedCashflowService: GetMatchedTransactionsByCashflow,
  ) {}

  /**
   * Retrieves the perfect invoice/bill/vendor credit/credit note/transfer match
   * of each given uncategorized transaction. A perfect match has the same amount
   * and the same date: deposits are matched to unpaid invoices and to vendor
   * credits with remaining credit (refunds), withdrawals to unpaid bills and
   * to credit notes with remaining credit (refunds). Transfers between bank
   * accounts match either direction and may be a few days apart.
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

    const [
      invoiceMatches,
      vendorCreditMatches,
      billMatches,
      creditNoteMatches,
      transfersByTransaction,
    ] = await Promise.all([
      deposits.length > 0 ? this.getInvoiceCandidates(deposits) : [],
      deposits.length > 0 ? this.getVendorCreditCandidates(deposits) : [],
      withdrawals.length > 0 ? this.getBillCandidates(withdrawals) : [],
      withdrawals.length > 0 ? this.getCreditNoteCandidates(withdrawals) : [],
      this.getTransferCandidates(transactions),
    ]);
    // An invoice and a vendor credit on the same key make it ambiguous.
    const invoicesByKey = groupBy(
      [...invoiceMatches, ...vendorCreditMatches],
      (m) => matchKey(m.amount, m.date),
    );
    // A bill and a credit note on the same key make it ambiguous.
    const billsByKey = groupBy([...billMatches, ...creditNoteMatches], (m) =>
      matchKey(m.amount, m.date),
    );

    // How many of the bank lines each transfer fits.
    const transferUses = new Map<number, number>();
    for (const transfers of transfersByTransaction.values()) {
      for (const { transactionId } of transfers) {
        transferUses.set(
          transactionId,
          (transferUses.get(transactionId) ?? 0) + 1,
        );
      }
    }

    return transactions.reduce((acc, transaction) => {
      const key = matchKey(transaction.amount, transaction.date);
      const documents =
        (transaction.amount > 0 ? invoicesByKey[key] : billsByKey[key]) ?? [];
      const transfers = transfersByTransaction.get(transaction.id) ?? [];
      const sameDay = [
        ...documents,
        ...transfers.filter(
          (t) => dateKey(t.date) === dateKey(transaction.date),
        ),
      ];
      // Transfers on nearby days only count when nothing fits the exact day.
      const isNearby = sameDay.length === 0;
      const candidates = isNearby ? transfers : sameDay;

      if (candidates.length !== 1) return acc;

      // Another bank line fits the same nearby transfer just as well.
      const [match] = candidates;
      if (isNearby && transferUses.get(match.transactionId) > 1) return acc;

      acc.push({ uncategorizedTransactionId: transaction.id, match });
      return acc;
    }, [] as Array<PerfectMatchedTransactionPOJO>);
  }

  /**
   * Open transfers that fit each of the given bank lines: same bank account,
   * same direction and amount, at most a few days apart.
   */
  private async getTransferCandidates(
    transactions: Array<UncategorizedBankTransaction>,
  ): Promise<Map<number, Array<MatchedTransactionPOJO>>> {
    const candidates = new Map<number, Array<MatchedTransactionPOJO>>();

    for (const accountId of uniq(transactions.map((t) => t.accountId))) {
      const lines = transactions.filter((t) => t.accountId === accountId);
      const [firstDay, endDay] = dateRange(lines);
      const transfers = await this.matchedCashflowService.getTransfers(
        accountId,
        moment(firstDay)
          .subtract(TRANSFER_DAYS_TOLERANCE, 'days')
          .format('YYYY-MM-DD'),
        moment(endDay)
          .add(TRANSFER_DAYS_TOLERANCE, 'days')
          .format('YYYY-MM-DD'),
      );
      for (const line of lines) {
        const normal = line.amount > 0 ? 'debit' : 'credit';

        candidates.set(
          line.id,
          transfers.filter(
            (transfer) =>
              transfer.transactionNormal === normal &&
              amountKey(transfer.amount) === amountKey(line.amount) &&
              Math.abs(
                moment(dateKey(transfer.date)).diff(dateKey(line.date), 'days'),
              ) <= TRANSFER_DAYS_TOLERANCE,
          ),
        );
      }
    }
    return candidates;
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
   * Published vendor credits with remaining credit on the deposits dates,
   * matched on their remaining credit (the amount a match refunds).
   */
  private async getVendorCreditCandidates(
    deposits: Array<UncategorizedBankTransaction>,
  ): Promise<Array<MatchedTransactionPOJO>> {
    const [fromDate, toDate] = dateRange(deposits);
    const vendorCredits = await this.vendorCreditModel()
      .query()
      .onBuild((q) => {
        q.modify('open');
        q.where('vendorCreditDate', '>=', fromDate);
        q.where('vendorCreditDate', '<', toDate);
      });
    const matches: Array<MatchedTransactionPOJO> =
      await this.transformer.transform(
        vendorCredits,
        new GetMatchedTransactionVendorCreditsTransformer(),
      );
    return matches.filter((m) => m.amount > 0);
  }

  /**
   * Published credit notes with remaining credit on the withdrawals dates,
   * matched on their remaining credit (the amount a match refunds).
   */
  private async getCreditNoteCandidates(
    withdrawals: Array<UncategorizedBankTransaction>,
  ): Promise<Array<MatchedTransactionPOJO>> {
    const [fromDate, toDate] = dateRange(withdrawals);
    const creditNotes = await this.creditNoteModel()
      .query()
      .onBuild((q) => {
        q.modify('open');
        q.where('creditNoteDate', '>=', fromDate);
        q.where('creditNoteDate', '<', toDate);
      });
    const matches: Array<MatchedTransactionPOJO> =
      await this.transformer.transform(
        creditNotes,
        new GetMatchedTransactionCreditNotesTransformer(),
      );
    return matches.filter((m) => m.amount > 0);
  }

  /**
   * Unpaid, published and not matched bills on the withdrawals dates,
   * matched on their due amount (total incl. tax, discount and adjustment).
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
    const matches: Array<MatchedTransactionPOJO> =
      await this.transformer.transform(
        bills,
        new GetMatchedTransactionBillsTransformer(),
      );
    return matches.filter((m) => m.amount > 0);
  }
}
