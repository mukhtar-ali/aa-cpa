import { Injectable } from '@nestjs/common';
import { ContentAuditService } from '@/audit/content-audit.service';

@Injectable()
export class ReorderSectorsService {
    constructor(private readonly contentAudit: ContentAuditService) {}

    /** New manual order; 409 when `expected` is stale (feature 005, Story 2). */
    async reorder(items: { id: string; order: number }[], expected?: string[]) {
        return this.contentAudit.reorder('sector', items, expected);
    }
}
