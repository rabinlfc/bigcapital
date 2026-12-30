import { Inject, Injectable } from '@nestjs/common';
import type { AccountTransactionsReportQueryDto } from './AccountTransactionsReportQuery.dto';
import type { WithAccountingBasis } from '../../common/AccountingBasisService';
import { getReferencesContactsNames } from '@/modules/Accounts/_utils/getReferencesContactsNames';
import { Account } from '@/modules/Accounts/models/Account.model';
import { AccountTransaction } from '@/modules/Accounts/models/AccountTransaction.model';
import { AccountRepository } from '@/modules/Accounts/repositories/Account.repository';
import type { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';

@Injectable()
export class AccountTransactionsReportRepository {
  constructor(
    private readonly accountRepository: AccountRepository,

    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,

    @Inject(AccountTransaction.name)
    private readonly accountTransactionModel: TenantModelProxy<
      typeof AccountTransaction
    >,
  ) {}

  /**
   * Retrieves the account or throws not found error.
   * @param {number} accountId
   * @returns {Promise<Account>}
   */
  public async getAccount(accountId: number): Promise<Account> {
    return this.accountModel().query().findById(accountId).throwIfNotFound();
  }

  /**
   * Retrieves the entries of the account and its sub-accounts, the same ones
   * the profit and loss sheet adds up.
   * @param {WithAccountingBasis<AccountTransactionsReportQueryDto>} query
   * @returns {Promise<AccountTransaction[]>}
   */
  public async getEntries({
    accountId,
    fromDate,
    toDate,
    basis,
    branchesIds,
  }: WithAccountingBasis<AccountTransactionsReportQueryDto>): Promise<
    AccountTransaction[]
  > {
    const accountsGraph = await this.accountRepository.getDependencyGraph();
    const subAccountsIds = accountsGraph
      .dependenciesOf(accountId.toString())
      .map(Number);

    return this.accountTransactionModel()
      .query()
      .onBuild((query) => {
        query.whereIn('accountId', [accountId, ...subAccountsIds]);
        query.modify('filterDateRange', fromDate, toDate);
        query.modify('filterByBasis', basis);

        if (branchesIds?.length) {
          query.modify('filterByBranches', branchesIds);
        }
        query.withGraphFetched('[account, contact]');
        query.orderBy([
          { column: 'date', order: 'desc' },
          { column: 'id', order: 'desc' },
        ]);
      });
  }

  /**
   * Retrieves the customers and vendors names by the transaction reference.
   * @param {AccountTransaction[]} entries
   * @returns {Promise<Map<string, string>>}
   */
  public getContactsNames(
    entries: AccountTransaction[],
  ): Promise<Map<string, string>> {
    return getReferencesContactsNames(this.accountTransactionModel, entries);
  }
}
