import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { AuditTargetType } from '@repo/shared';
import { Observable } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { AuditService } from './audit.service';
import { currentAuditContext } from './request-context';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Signed-in writes that are not admin actions worth a trail entry (session plumbing). */
const IGNORED = [
    /^\/api\/auth\/(logout|refresh|csrf-token)\b/,
    /^\/api\/monitoring\//,
    /^\/api\/upload\b/,
    // A preview changes nothing: the content is saved (and audited) only by the section save.
    /^\/api\/admin\/preview-drafts\b/,
];

const SEGMENT_TYPES: Array<[RegExp, AuditTargetType]> = [
    [/\/services\b/, 'service'],
    [/\/sectors\b/, 'sector'],
    [/\/(news|articles)\b/, 'article'],
    [/\/authors\b/, 'author'],
    [/\/article-categories\b/, 'article_category'],
    [/\/job-departments\b/, 'job_department'],
    [/\/(jobs|careers-page)\b/, 'job'],
    [/\/applications?\b/, 'application'],
    [/\/offices\b/, 'office'],
    [/\/testimonials\b/, 'testimonial'],
    [/\/client-logos\b/, 'client_logo'],
    [/\/credentials\b/, 'credential'],
    [/\/faqs\b/, 'faq'],
    [/\/leads\b/, 'lead'],
    [/\/redirects\b/, 'redirect'],
    [/\/users\b|\/auth\//, 'user'],
    [/\/sections\b|\/common\/|\/seo\b|\/page-hero\b/, 'section'],
    [/\/media\b/, 'media'],
];

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function targetTypeForPath(path: string): AuditTargetType {
    return SEGMENT_TYPES.find(([pattern]) => pattern.test(path))?.[1] ?? 'system';
}

/**
 * Safety net for the audit trail (research R1): every successful write by a signed-in user that did not already record
 * a specific event gets a generic `admin.write` event, so no admin route can be forgotten. Specific events (with labels
 * and before/after values) are written by the services themselves. The change is already committed here, so a failure
 * is logged, not thrown.
 */
@Injectable()
export class AuditOnWriteInterceptor implements NestInterceptor {
    private readonly logger = new Logger(AuditOnWriteInterceptor.name);

    constructor(private readonly audit: AuditService) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        const req = context.switchToHttp().getRequest();
        if (!req?.user || !WRITE_METHODS.has(req.method)) return next.handle();
        const path = String(req.originalUrl || req.url || '').split('?')[0] ?? '';
        if (IGNORED.some((pattern) => pattern.test(path))) return next.handle();
        return next.handle().pipe(
            mergeMap(async (result) => {
                if (currentAuditContext()?.audited) return result;
                const targetId = (req.params && (req.params.id || req.params.jobId || req.params.type)) || UUID.exec(path)?.[0] || null;
                await this.audit
                    .record({
                        action: 'admin.write',
                        targetType: targetTypeForPath(path),
                        targetId,
                        meta: { method: req.method, route: req.route?.path ?? path },
                    })
                    .catch((err) => this.logger.error({ err }, 'Could not write the generic audit event'));
                return result;
            }),
        );
    }
}
