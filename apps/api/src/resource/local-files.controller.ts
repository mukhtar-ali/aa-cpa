import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import { basename, extname } from 'node:path';
import { Controller, Get, NotFoundException, Query, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { safeHttpUrl } from '@repo/shared';
import { resolveStorageDriverName } from './storage/storage-config';
import { customEnv } from '@/config/custom-env';
import { LOCAL_DOWNLOAD_PATH, LocalStorage } from './storage/local.storage';
import { downloadNameFromKey } from './storage/storage-keys';

const CONTENT_TYPES: Record<string, string> = { '.pdf': 'application/pdf' };

/**
 * Download link for private files (applicants' résumés) when files live on local disk. It is deliberately NOT behind a
 * login: like an S3 presigned URL, the link itself (key + expiry + HMAC from LocalStorage.signedReadUrl) is the
 * authorisation, so the admin can open it from a plain link. Every failure is the same 404.
 */
@Controller()
export class LocalFilesController {
    private readonly storage = new LocalStorage();

    @Throttle({ default: { limit: 60, ttl: 15 * 60 * 1000 } })
    @Get(LOCAL_DOWNLOAD_PATH)
    async download(@Query() query: Record<string, string>, @Res() res: Response): Promise<void> {
        if (resolveStorageDriverName(customEnv) !== 'local') throw new NotFoundException();
        const found = this.storage.verifyDownload({ key: query.key, exp: query.exp, sig: query.sig, disposition: query.disposition });
        if (!found) throw new NotFoundException();
        try {
            await fs.access(found.path);
        } catch {
            throw new NotFoundException();
        }

        const name = basename(found.path);
        const type = CONTENT_TYPES[extname(name).toLowerCase()];
        // Only a PDF is ever rendered in the browser; an inline link to anything else is as good as no link.
        if (found.inline && !type) throw new NotFoundException();
        res.setHeader('Content-Type', type ?? 'application/octet-stream');
        // The stored name only contains letters, digits . _ -.
        res.setHeader('Content-Disposition', `${found.inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(downloadNameFromKey(name))}`);
        if (found.inline) this.allowAdminFrame(res);
        res.setHeader('Cache-Control', 'private, no-store');
        createReadStream(found.path).on('error', () => res.destroy()).pipe(res);
    }

    /** The one response the admin may put in a frame (its CV viewer). Without a usable admin address nothing changes. */
    private allowAdminFrame(res: Response): void {
        const admin = safeHttpUrl(customEnv.ADMIN_PORTAL_URL);
        if (!admin) return;
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Security-Policy', `frame-ancestors ${new URL(admin).origin}`);
    }
}
