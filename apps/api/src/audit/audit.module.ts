import { Global, Module } from '@nestjs/common';
import { AuditController } from './audit.controller';
import { AuditPruneCron } from './audit-prune.cron';
import { AuditQueryService } from './audit-query.service';
import { AuditService } from './audit.service';
import { ContentAuditService } from './content-audit.service';

/** Audit trail (feature 005). Global so any service can record events without importing the module. */
@Global()
@Module({
    controllers: [AuditController],
    providers: [AuditService, AuditQueryService, AuditPruneCron, ContentAuditService],
    exports: [AuditService, ContentAuditService],
})
export class AuditModule {}
