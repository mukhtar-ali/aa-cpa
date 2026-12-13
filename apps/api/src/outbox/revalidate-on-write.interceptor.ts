import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { PrismaService } from '@/prisma/prisma.service';
import { enqueueRevalidate } from './revalidate';
import { tagsForAdminWrite } from './admin-write-tags';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * After every successful content change made by a signed-in editor, tells the web app which cached pages are stale. Done here,
 * once, so a new admin route cannot be forgotten service by service (most content types never revalidated at all).
 */
@Injectable()
export class RevalidateOnWriteInterceptor implements NestInterceptor {
    private readonly logger = new Logger(RevalidateOnWriteInterceptor.name);

    constructor(private readonly prisma: PrismaService) {}

    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        const req = context.switchToHttp().getRequest();
        // Public form posts have no user and change nothing the public site shows.
        if (!req?.user || !WRITE_METHODS.has(req.method)) return next.handle();
        const tags = tagsForAdminWrite(String(req.originalUrl || req.url || ''), req.body);
        if (tags.length === 0) return next.handle();
        return next.handle().pipe(
            mergeMap(async (result) => {
                // The change is already saved: a failure to queue the refresh must not turn it into an error.
                await enqueueRevalidate(this.prisma, tags).catch((err) =>
                    this.logger.error({ err }, 'Could not queue the web revalidation'),
                );
                return result;
            }),
        );
    }
}
