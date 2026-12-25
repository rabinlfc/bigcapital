import { Module } from '@nestjs/common';
import { AttachmentsModule } from '@/modules/Attachments/Attachment.module';
import { TenancyModule } from '@/modules/Tenancy/Tenancy.module';
import { RolesModule } from '@/modules/Roles/Roles.module';
import { FinancialSheetCommonModule } from '@/modules/FinancialStatements/common/FinancialSheetCommon.module';
import { AiAssistantController } from './AiAssistant.controller';
import { AiConversationsController } from './AiConversations.controller';
import { AiAssistantService } from './AiAssistant.service';
import { AiConversationService } from './AiConversation.service';
import { AiAccessGuard } from './AiAccess.guard';
import { DocumentExtractionController } from './documents/DocumentExtraction.controller';
import { DocumentExtractionService } from './documents/DocumentExtraction.service';
import { InvoiceClassificationController } from './documents/InvoiceClassification.controller';
import { InvoiceClassificationService } from './documents/InvoiceClassification.service';
import { LinesSummaryController } from './documents/LinesSummary.controller';
import { LinesSummaryService } from './documents/LinesSummary.service';
import { aiModelProvider } from './providers/ai-model.provider';

@Module({
  imports: [
    TenancyModule,
    RolesModule,
    FinancialSheetCommonModule,
    AttachmentsModule,
  ],
  controllers: [
    AiAssistantController,
    AiConversationsController,
    DocumentExtractionController,
    InvoiceClassificationController,
    LinesSummaryController,
  ],
  providers: [
    AiAssistantService,
    AiConversationService,
    AiAccessGuard,
    DocumentExtractionService,
    InvoiceClassificationService,
    LinesSummaryService,
    aiModelProvider,
  ],
})
export class AiAssistantModule {}
