import { Injectable, NestMiddleware } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';

/**
 * Per-request context for the audit trail (feature 005, research R1). Services record events without receiving the
 * request: the actor, address and request id are read from here. The request itself is kept (not copied) because the
 * auth guard sets `req.user` after middleware has run.
 */
export interface AuditRequestContext {
    req?: {
        ip?: string;
        user?: { id?: string; fullName?: string; permissions?: string[] };
        /** The verified preview token of a public read (set by PublicCacheInterceptor). */
        preview?: { draftId?: string } | null;
    };
    requestId: string;
    /** Set once a specific audit event was written, so the write interceptor does not add a generic one. */
    audited: boolean;
}

export const auditContext = new AsyncLocalStorage<AuditRequestContext>();

export function currentAuditContext(): AuditRequestContext | undefined {
    return auditContext.getStore();
}

/** Runs `fn` inside a fresh context (scripts, cron jobs and tests that have no HTTP request). */
export function runWithAuditContext<T>(context: Partial<AuditRequestContext>, fn: () => T): T {
    return auditContext.run({ requestId: randomUUID(), audited: false, ...context }, fn);
}

@Injectable()
export class AuditContextMiddleware implements NestMiddleware {
    use(req: any, _res: unknown, next: () => void) {
        auditContext.run({ req, requestId: randomUUID(), audited: false }, () => next());
    }
}
