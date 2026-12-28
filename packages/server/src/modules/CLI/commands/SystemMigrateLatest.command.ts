import { Command } from 'nest-commander';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BaseCommand } from './BaseCommand';
import {
  migrateToLatest,
  waitForDatabase,
  withMigrationLock,
} from '../utils/migrations';

@Injectable()
@Command({
  name: 'system:migrate:latest',
  description: 'Migrate latest migration of the system database.',
})
export class SystemMigrateLatestCommand extends BaseCommand {
  constructor(configService: ConfigService) {
    super(configService);
  }

  /** Migrates the system database once it is reachable and no other replica is migrating. */
  async run(): Promise<void> {
    try {
      const sysKnex = this.initSystemKnex();
      await waitForDatabase(sysKnex);
      const { batchNo, log, aheadReason } = await withMigrationLock(
        sysKnex,
        () => migrateToLatest(sysKnex),
      );

      if (aheadReason) {
        this.log(`Warning: the schema is newer than the code. ${aheadReason}`);
      }
      if (log.length === 0) {
        this.success('Already up to date');
      }

      this.success(`Batch ${batchNo} run: ${log.length} migrations`);
    } catch (error) {
      this.exit(error);
    }
  }
}
