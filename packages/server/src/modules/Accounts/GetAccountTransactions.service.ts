import { IAccountsTransactionsFilter } from './Accounts.types';
import { groupBy, uniqBy } from 'lodash';
import {
  AccountTransactionTransformer,
  getReferenceKey,
} from './AccountTransaction.transformer';
import { AccountTransaction } from './models/AccountTransaction.model';
import { Account } from './models/Account.model';
import { Inject, Injectable } from '@nestjs/common';
import { TransformerInjectable } from '../Transformer/TransformerInjectable.service';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { GetAccountTransactionResponseDto } from './dtos/GetAccountTransactionResponse.dto';
import { AccountingBasis } from '@/common/types/AccountingBasis';

@Injectable()
export class GetAccountTransactionsService {
  constructor(
    private readonly transformer: TransformerInjectable,

    @Inject(AccountTransaction.name)
    private readonly accountTransaction: TenantModelProxy<
      typeof AccountTransaction
    >,

    @Inject(Account.name)
    private readonly account: TenantModelProxy<typeof Account>,
  ) {}

  /**
   * Retrieve the accounts transactions.
   * @param {IAccountsTransactionsFilter} filter -
   */
  public getAccountsTransactions = async (
    filter: IAccountsTransactionsFilter,
  ): Promise<Array<GetAccountTransactionResponseDto>> => {
    // Retrieve the given account or throw not found error.
    if (filter.accountId) {
      await this.account().query().findById(filter.accountId).throwIfNotFound();
    }
    const transactions = await this.accountTransaction()
      .query()
      .onBuild((query) => {
        query.orderBy('date', 'DESC');

        // Cash-basis rows repeat accrual lines; the account balance skips them.
        query.modify('filterByBasis', AccountingBasis.Accrual);

        if (filter.accountId) {
          query.where('account_id', filter.accountId);
        }
        query.withGraphFetched('account');
        query.withGraphFetched('contact');
        query.limit(filter.limit || 50);
      });
    const contactsNames = await this.getReferencesContactsNames(transactions);

    // Transform the account transaction.
    return this.transformer.transform(
      transactions,
      new AccountTransactionTransformer(),
      { contactsNames },
    );
  };

  /**
   * Retrieves the contacts names of the entries that don't have a contact. Only
   * the receivable or payable entry of a bill or invoice has its contact, so
   * it's taken from the other entries of the same transaction.
   * @param {AccountTransaction[]} transactions
   * @returns {Promise<Map<string, string>>} - The names by the reference key.
   */
  private getReferencesContactsNames = async (
    transactions: AccountTransaction[],
  ): Promise<Map<string, string>> => {
    const references = uniqBy(
      transactions.filter((entry) => !entry.contactId && entry.referenceId),
      getReferenceKey,
    );
    if (references.length === 0) return new Map();

    const entries = await this.accountTransaction()
      .query()
      .distinct('referenceType', 'referenceId', 'contactId')
      .whereNotNull('contactId')
      .whereIn(
        ['referenceType', 'referenceId'],
        references.map((entry) => [entry.referenceType, entry.referenceId]),
      )
      .withGraphFetched('contact');

    // A manual journal may have many contacts, none of them is the one then.
    const names = new Map<string, string>();

    Object.values<AccountTransaction[]>(
      groupBy(entries, getReferenceKey),
    ).forEach((group) => {
      if (group.length === 1 && group[0].contact) {
        names.set(getReferenceKey(group[0]), group[0].contact.displayName);
      }
    });
    return names;
  };
}
