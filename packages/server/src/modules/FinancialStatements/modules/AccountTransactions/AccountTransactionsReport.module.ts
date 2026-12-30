import { Module } from '@nestjs/common';
import { AccountsModule } from '@/modules/Accounts/Accounts.module';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { FinancialSheetCommonModule } from '../../common/FinancialSheetCommon.module';
import { AccountTransactionsReportController } from './AccountTransactionsReport.controller';
import { AccountTransactionsReportRepository } from './AccountTransactionsReport.repository';
import { AccountTransactionsReportService } from './AccountTransactionsReport.service';

@Module({
  imports: [TenancyModule, AccountsModule, FinancialSheetCommonModule],
  controllers: [AccountTransactionsReportController],
  providers: [
    AccountTransactionsReportRepository,
    AccountTransactionsReportService,
  ],
})
export class AccountTransactionsReportModule {}
