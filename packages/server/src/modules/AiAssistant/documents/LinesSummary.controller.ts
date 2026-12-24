import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BillAction } from '@/modules/Bills/Bills.types';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { SummarizeLinesDto } from '../dtos/summarize-lines.dto';
import { LinesSummaryService } from './LinesSummary.service';

@Controller('ai/lines-summary')
@ApiExcludeController()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class LinesSummaryController {
  constructor(private readonly linesSummary: LinesSummaryService) {}

  /**
   * Summarizes the descriptions of the bill lines to one description.
   */
  @Post()
  @HttpCode(200)
  @RequirePermission(BillAction.Create, AbilitySubject.Bill)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  public async summarize(
    @Body() dto: SummarizeLinesDto,
  ): Promise<{ description: string }> {
    return { description: await this.linesSummary.summarize(dto.descriptions) };
  }
}
