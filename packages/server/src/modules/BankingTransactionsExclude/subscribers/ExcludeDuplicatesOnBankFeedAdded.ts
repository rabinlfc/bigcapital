import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { events } from '@/common/events/events';
import { IPlaidTransactionsSyncedEventPayload } from '@/modules/BankingPlaid/types/BankingPlaid.types';
import { UncategorizedBankTransaction } from '@/modules/BankingTransactions/models/UncategorizedBankTransaction';
import type { IImportFileCommitedEventPayload } from '@/modules/Import/interfaces';
import { ExcludeDuplicateBankTransactionsService } from '../commands/ExcludeDuplicateBankTransactions.service';

@Injectable()
export class ExcludeDuplicatesOnBankFeedAdded {
  constructor(
    private readonly excludeDuplicates: ExcludeDuplicateBankTransactionsService,
  ) {}

  /** Excludes the synced lines the account already has from an earlier batch. */
  @OnEvent(events.plaid.onTransactionsSynced)
  public async excludeDuplicatesOnPlaidSynced({
    batch,
    trx,
  }: IPlaidTransactionsSyncedEventPayload): Promise<void> {
    await this.excludeDuplicates.excludeBatchDuplicates(batch, trx);
  }

  /** Excludes the imported lines the account already has from an earlier batch. */
  @OnEvent(events.import.onImportCommitted)
  public async excludeDuplicatesOnImportCommitted({
    meta,
    params,
  }: IImportFileCommitedEventPayload): Promise<void> {
    const batch = params?.batch;
    if (
      meta.resource !== UncategorizedBankTransaction.name ||
      !meta.createdCount ||
      typeof batch !== 'string' ||
      !batch.trim()
    ) {
      return;
    }
    await this.excludeDuplicates.excludeBatchDuplicates(batch);
  }
}
