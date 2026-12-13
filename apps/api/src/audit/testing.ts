import type { ContentAuditService } from './content-audit.service';

/** Unit-test stand-in for ContentAuditService: runs each write against the given client and records nothing. */
export function passThroughContentAudit(db: unknown): ContentAuditService {
    return {
        change: (_type: string, _id: unknown, run: (tx: unknown) => Promise<unknown>) => run(db),
        create: (_type: string, run: (tx: unknown) => Promise<unknown>) => run(db),
        snapshot: async () => null,
        record: async () => undefined,
        recordSaved: async () => undefined,
    } as unknown as ContentAuditService;
}
