import { currentAuditContext } from '@/audit/request-context';
import type { PrismaService } from '@/prisma/prisma.service';

/**
 * The unsaved content to show instead of the saved section, or `undefined`. Only for a request whose preview token was
 * verified (`PublicCacheInterceptor` sets `req.preview`), names a draft, and that draft is for this section and has not
 * expired. Everyone else reads the saved content.
 */
export async function readPreviewDraft(prisma: PrismaService, sectionType: string): Promise<unknown | undefined> {
    const draftId = currentAuditContext()?.req?.preview?.draftId;
    if (!draftId) return undefined;
    const draft = await prisma.previewDraft.findFirst({ where: { id: draftId, sectionType, expiresAt: { gt: new Date() } } });
    return draft?.data ?? undefined;
}
