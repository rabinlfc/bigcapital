import { BadRequestException, Injectable } from '@nestjs/common';
import * as moment from 'moment';
import { I18nService } from 'nestjs-i18n';
import { AccountingBasisService } from '../../common/AccountingBasisService';
import { FinancialSheetMeta } from '../../common/FinancialSheetMeta';
import { AccountTransactionsReportRepository } from './AccountTransactionsReport.repository';
import { getEntryAmount, sumAmounts } from './_utils';
import type { AccountTransactionsReportQueryDto } from './AccountTransactionsReportQuery.dto';
import type {
  AccountTransactionsReportEntryDto,
  AccountTransactionsReportResponseDto,
} from './AccountTransactionsReportResponse.dto';
import { getReferenceKey } from '@/modules/Accounts/AccountTransaction.transformer';
import type { AccountTransaction } from '@/modules/Accounts/models/AccountTransaction.model';
import { formatNumber } from '@/utils/format-number';

@Injectable()
export class AccountTransactionsReportService {
  constructor(
    private readonly repository: AccountTransactionsReportRepository,
    private readonly accountingBasis: AccountingBasisService,
    private readonly sheetMeta: FinancialSheetMeta,
    private readonly i18n: I18nService,
  ) {}

  /**
   * Retrieves the transactions of the account with their total, which equals
   * the amount of the account in the profit and loss sheet.
   * @param {AccountTransactionsReportQueryDto} query
   * @returns {Promise<AccountTransactionsReportResponseDto>}
   */
  public async getReport(
    query: AccountTransactionsReportQueryDto,
  ): Promise<AccountTransactionsReportResponseDto> {
    const { accountId, fromDate, toDate } = query;

    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException(
        this.i18n.t('account_transactions_report.invalid_range'),
      );
    }
    const resolvedQuery = await this.accountingBasis.resolveQuery(query);
    const [account, entries, commonMeta] = await Promise.all([
      this.repository.getAccount(accountId),
      this.repository.getEntries(resolvedQuery),
      this.sheetMeta.meta(),
    ]);
    const contactsNames = await this.repository.getContactsNames(entries);
    const dateFormat = commonMeta.dateFormat || 'DD MMM YYYY';

    /** Formats the date as the organization does. */
    const formatDate = (date: Date | string) => moment(date).format(dateFormat);

    /** Formats the amount in the base currency. */
    const formatAmount = (amount: number) =>
      formatNumber(amount, { currencyCode: commonMeta.baseCurrency });

    /** Maps the ledger entry to the row of the list. */
    const toRow = (
      entry: AccountTransaction,
    ): AccountTransactionsReportEntryDto => {
      const amount = getEntryAmount(entry);

      return {
        id: entry.id,
        date: moment(entry.date).format('YYYY-MM-DD'),
        formattedDate: formatDate(entry.date),
        referenceType: entry.referenceType,
        referenceId: entry.referenceId,
        transactionType: entry.referenceTypeFormatted
          ? this.i18n.t(entry.referenceTypeFormatted)
          : entry.referenceType,
        transactionNumber: entry.transactionNumber || null,
        referenceNumber: entry.referenceNumber || null,
        contactName:
          entry.contact?.displayName ??
          contactsNames.get(getReferenceKey(entry)) ??
          null,
        accountName: entry.account.name,
        description: entry.note || null,
        amount,
        formattedAmount: formatAmount(amount),
      };
    };
    const transactions = entries.map(toRow);
    const total = sumAmounts(transactions);

    return {
      account: {
        id: account.id,
        name: account.name,
        code: account.code || null,
      },
      transactions,
      total,
      formattedTotal: formatAmount(total),
      meta: {
        ...commonMeta,
        dateFormat,
        sheetName: this.i18n.t('account_transactions_report.sheet_name'),
        formattedFromDate: fromDate ? formatDate(fromDate) : null,
        formattedToDate: toDate ? formatDate(toDate) : null,
        basis: resolvedQuery.basis,
      },
    };
  }
}
