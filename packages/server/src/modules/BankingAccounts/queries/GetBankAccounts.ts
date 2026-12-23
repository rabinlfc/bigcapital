import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ACCOUNT_TYPE } from '@/constants/accounts';
import { Account } from '@/modules/Accounts/models/Account.model';
import { BankingReconciliationRepository } from '@/modules/BankingReconciliation/queries/BankingReconciliationRepository';
import { CashflowAccountTransformer } from '@/modules/BankingTransactions/queries/BankAccountTransformer';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { DynamicListService } from '@/modules/DynamicListing/DynamicList.service';
import { BankAccountsQueryDto } from '../dtos/BankAccountsQuery.dto';
import { IDynamicListFilter } from '@/modules/DynamicListing/DynamicFilter/DynamicFilter.types';

const cashflowAccountTypes = [
  ACCOUNT_TYPE.BANK,
  ACCOUNT_TYPE.CASH,
  ACCOUNT_TYPE.CREDIT_CARD,
];

@Injectable()
export class GetBankAccountsService {
  constructor(
    private readonly dynamicListService: DynamicListService,
    private readonly transformer: TransformerInjectable,
    private readonly reconciliationRepository: BankingReconciliationRepository,

    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,
  ) {}

  /**
   * Retrieve the cash flow accounts.
   * @param {ICashflowAccountsFilter} filterDTO - Filter DTO.
   * @returns {ICashflowAccount[]}
   */
  public async getCashflowAccounts(filterDTO: BankAccountsQueryDto) {
    const _filterDto = {
      sortOrder: 'desc',
      columnSortBy: 'created_at',
      inactiveMode: false,
      ...filterDTO,
    };
    // Parsees accounts list filter DTO.
    const filter =
      this.dynamicListService.parseStringifiedFilter<BankAccountsQueryDto>(
        _filterDto,
      );

    // Dynamic list service.
    const dynamicList = await this.dynamicListService.dynamicList(
      this.accountModel(),
      filter as IDynamicListFilter,
    );
    // Retrieve accounts model based on the given query.
    const accounts = await this.accountModel()
      .query()
      .withGraphFetched('plaidItem')
      .onBuild((builder) => {
        dynamicList.buildQuery()(builder);

        builder.whereIn('account_type', cashflowAccountTypes);
        builder.modify('inactiveMode', filter.inactiveMode);
      });
    await this.loadUnreconciledCounts(accounts);

    // Retrieves the transformed accounts.
    const transformed = await this.transformer.transform(
      accounts,
      new CashflowAccountTransformer(),
    );

    return transformed;
  }

  async getCashflowAccount(bankAccountId: number) {
    const account = await this.accountModel()
      .query()
      .findById(bankAccountId)
      .whereIn('account_type', cashflowAccountTypes)
      .withGraphFetched('plaidItem');

    if (!account) {
      throw new NotFoundException('Bank account not found.');
    }

    await this.loadUnreconciledCounts([account]);

    return this.transformer.transform(
      account,
      new CashflowAccountTransformer(),
    );
  }

  /** Sets the unreconciled ledger lines count on each of the given accounts. */
  private async loadUnreconciledCounts(accounts: Account[]) {
    const counts =
      await this.reconciliationRepository.getUnreconciledTransactionsCounts(
        accounts.map(({ id }) => id),
      );
    accounts.forEach((account) => {
      account['unreconciledTransactions'] = counts.get(account.id) ?? 0;
    });
  }
}
