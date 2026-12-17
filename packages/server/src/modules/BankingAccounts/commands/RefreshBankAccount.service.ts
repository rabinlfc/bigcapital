import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Account } from '@/modules/Accounts/models/Account.model';
import { ServiceError } from '@/modules/Items/ServiceError';
import { ERRORS } from '../types/BankAccounts.types';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import {
  UpdateBankingPlaidTransitionsJob,
  UpdateBankingPlaidTransitionsQueueJob,
} from '@/modules/BankingPlaid/types/BankingPlaid.types';

@Injectable()
export class RefreshBankAccountService {
  constructor(
    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,

    @InjectQueue(UpdateBankingPlaidTransitionsQueueJob)
    private readonly updateTransitionsQueue: Queue,
  ) {}

  /**
   * Fetches the latest transactions of the given bank account from Plaid.
   * Transactions are never fetched automatically, so this is the only way
   * they get imported.
   * @param {number} bankAccountId - Bank account identifier.
   * @returns {Promise<void>}
   */
  public async refreshBankAccount(bankAccountId: number) {
    const bankAccount = await this.accountModel()
      .query()
      .findById(bankAccountId)
      .withGraphFetched('plaidItem')
      .throwIfNotFound();

    // Can't continue if the given account is not linked with Plaid item.
    if (!bankAccount.plaidItem) {
      throw new ServiceError(ERRORS.BANK_ACCOUNT_NOT_CONNECTED);
    }
    // The sync job skips paused items, so tell the user instead of
    // silently doing nothing.
    if (bankAccount.plaidItem.isPaused) {
      throw new ServiceError(ERRORS.BANK_ACCOUNT_FEEDS_ALREADY_PAUSED);
    }
    const { plaidItemId } = bankAccount.plaidItem;

    // Deduplicated by the Plaid item id so repeated clicks coalesce into a
    // single in-flight sync.
    await this.updateTransitionsQueue.add(
      UpdateBankingPlaidTransitionsJob,
      { plaidItemId },
      { deduplication: { id: plaidItemId } },
    );
  }
}
