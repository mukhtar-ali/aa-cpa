import { Controller, Get, HttpStatus, Param, Query, Res } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';
import { ProtectedWithPermissions } from '@/auth/decorators/auth.decorator';
import { escapeCsvCell } from '@/leads/leads.service';
import { AuditQueryService } from './audit-query.service';
import { AuditService } from './audit.service';

/** Excel needs the byte-order mark to read the file as UTF-8 (Arabic names). */
const BOM = String.fromCharCode(0xfeff);
const CSV_COLUMNS = ['at', 'actorName', 'actorKind', 'action', 'targetType', 'targetId', 'targetLabel', 'ipAddress', 'changes', 'meta'] as const;

/** Audit Log (feature 005, contracts/api-additions.md). Read-only by design: there is no write route for events. */
@Controller('api/admin/audit')
export class AuditController {
    constructor(
        private readonly query: AuditQueryService,
        private readonly audit: AuditService,
    ) {}

    @Get()
    @ProtectedWithPermissions(PermissionEnum.AdminPortalAuditView)
    list(@Query() raw: Record<string, unknown>) {
        return this.query.page(this.query.parse(raw));
    }

    @Get('export.csv')
    @ProtectedWithPermissions(PermissionEnum.AdminPortalAuditExport)
    async exportCsv(@Query() raw: Record<string, unknown>, @Res() res: any) {
        const query = this.query.parse(raw);
        const filters = Object.fromEntries(Object.entries(query).filter(([key]) => key !== 'cursor' && key !== 'limit'));
        // Recorded before any data leaves the server: no event, no export.
        await this.audit.record({ action: 'audit.export', targetType: 'audit', meta: { filters } });
        res.status(HttpStatus.OK);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="audit-log.csv"');
        res.write(`${BOM}${CSV_COLUMNS.join(',')}\n`);
        for await (const event of this.query.all(query)) {
            res.write(`${CSV_COLUMNS.map((column) => escapeCsvCell(event[column])).join(',')}\n`);
        }
        res.end();
    }

    @Get(':id')
    @ProtectedWithPermissions(PermissionEnum.AdminPortalAuditView)
    byId(@Param('id') id: string) {
        return this.query.byId(id);
    }
}
