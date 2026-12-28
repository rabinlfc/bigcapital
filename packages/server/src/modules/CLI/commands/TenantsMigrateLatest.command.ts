import { Command, Option } from 'nest-commander';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PromisePool } from '@supercharge/promise-pool';
import { BaseCommand } from './BaseCommand';
import {
  migrateToLatest,
  waitForDatabase,
  withMigrationLock,
} from '../utils/migrations';

interface TenantsMigrateLatestOptions {
  tenant_id?: string;
}

@Injectable()
@Command({
  name: 'tenants:migrate:latest',
  description: 'Migrate all tenants or the given tenant id.',
})
export class TenantsMigrateLatestCommand extends BaseCommand {
  private readonly MIGRATION_CONCURRENCY = 10;

  constructor(configService: ConfigService) {
    super(configService);
  }

  @Option({
    flags: '-t, --tenant_id [tenant_id]',
    description: 'Which organization id do you migrate.',
  })
  parseTenantId(val: string): string {
    return val;
  }

  /**
   * Migrates one tenant database. A tenant whose database does not exist has
   * nothing to migrate or serve, so it is reported instead of failing the run.
   */
  private async migrateTenant(organizationId: string): Promise<void> {
    const tenantDb = `${this.configService.get('tenantDatabase.dbNamePrefix')}${organizationId}`;
    const tenantKnex = this.initTenantKnex(organizationId);

    try {
      const { batchNo, log, aheadReason } = await migrateToLatest(tenantKnex);

      if (aheadReason) {
        this.log(
          `Warning: the schema of ${tenantDb} is newer than the code. ${aheadReason}`,
        );
      }
      if (log.length === 0) {
        this.log('Already up to date');
      }
      this.log(
        `Tenant ${tenantDb} > Batch ${batchNo} run: ${log.length} migrations`,
      );
      this.log('-------------------');
    } catch (error) {
      if (error.code !== 'ER_BAD_DB_ERROR') {
        throw error;
      }
      this.log(`Warning: skipped ${tenantDb}, the database does not exist.`);
    } finally {
      await tenantKnex.destroy();
    }
  }

  /** Migrates the given tenants, letting every one finish before reporting the failures. */
  private async migrateTenants(organizationIds: string[]): Promise<void> {
    const failed: string[] = [];

    await PromisePool.withConcurrency(this.MIGRATION_CONCURRENCY)
      .for(organizationIds)
      .process(async (organizationId) => {
        try {
          await this.migrateTenant(organizationId);
        } catch (error) {
          failed.push(organizationId);
          console.error(`Tenant ${organizationId} failed:\n${error.stack}`);
        }
      });

    // Exiting on the first failure would kill the migrations still in flight.
    if (failed.length > 0) {
      this.exit(
        `${failed.length} of ${organizationIds.length} tenants failed to migrate: ${failed.join(', ')}`,
      );
    }
  }

  /** Migrates all initialized tenants, or only the given one. */
  async run(
    passedParams: string[],
    options: TenantsMigrateLatestOptions,
  ): Promise<void> {
    try {
      const sysKnex = this.initSystemKnex();
      await waitForDatabase(sysKnex);

      await withMigrationLock(sysKnex, async () => {
        const tenants = await this.getAllInitializedTenants(sysKnex);
        const tenantsOrgsIds: string[] = tenants.map(
          (tenant: any) => tenant.organizationId,
        );

        if (!options.tenant_id) {
          await this.migrateTenants(tenantsOrgsIds);
          this.success('All tenants are migrated.');
        }
        if (tenantsOrgsIds.indexOf(options.tenant_id) === -1) {
          this.exit(`The given tenant id ${options.tenant_id} does not exist.`);
        }
        await this.migrateTenants([options.tenant_id]);
      });
      // Close the pool so the process can end.
      await sysKnex.destroy();
    } catch (error) {
      this.exit(error);
    }
  }
}
