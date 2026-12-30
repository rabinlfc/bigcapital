import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ReportsAction } from '../../types/Report.types';
import { AccountTransactionsReportService } from './AccountTransactionsReport.service';
import { AccountTransactionsReportQueryDto } from './AccountTransactionsReportQuery.dto';
import { AccountTransactionsReportResponseDto } from './AccountTransactionsReportResponse.dto';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';

@Controller('reports/account-transactions')
@ApiTags('Reports')
@ApiCommonHeaders()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class AccountTransactionsReportController {
  constructor(private readonly report: AccountTransactionsReportService) {}

  /**
   * Lists the transactions behind an account's amount in the profit and loss
   * sheet. They're ledger entries, so it takes the general ledger permission.
   */
  @Get()
  @RequirePermission(ReportsAction.READ_GENERAL_LEDGET, AbilitySubject.Report)
  @ApiOperation({
    summary: 'Get the transactions that make up the amount of an account',
  })
  @ApiOkResponse({
    description: 'The transactions of the account and its sub-accounts',
    type: AccountTransactionsReportResponseDto,
  })
  public getAccountTransactions(
    @Query() query: AccountTransactionsReportQueryDto,
  ): Promise<AccountTransactionsReportResponseDto> {
    return this.report.getReport(query);
  }
}
