import { ForbiddenException, ServiceUnavailableException, type Logger } from '@nestjs/common';
import { customEnv } from '@/config/custom-env';
import type { PrismaService } from '@/prisma/prisma.service';

/** What the admin saves under Settings > Spam & Bot Protection (`SpamSettingsSchema`). */
export interface SpamSettingsData {
    turnstileEnabled?: boolean;
    turnstileSiteKey?: string;
    minFillSeconds?: number;
}

export const DEFAULT_MIN_FILL_SECONDS = 3;

export async function readSpamSettings(prisma: PrismaService): Promise<SpamSettingsData> {
    const section = await prisma.section?.findUnique({ where: { type: 'spam-settings' } });
    return (section?.data as SpamSettingsData | null | undefined) ?? {};
}

const turnstileSecret = () => customEnv.TURNSTILE_SECRET || process.env.TURNSTILE_SECRET || '';

/**
 * The site key the website shows the Cloudflare Turnstile widget with, or nothing when the check is off or incomplete. The
 * forms and the verification below use the same rule: a check the visitor cannot see must not be demanded of them.
 */
export function humanCheckSiteKey(settings: SpamSettingsData): string | undefined {
    const siteKey = settings.turnstileSiteKey?.trim();
    return settings.turnstileEnabled && siteKey && turnstileSecret() ? siteKey : undefined;
}

export function minFillMs(settings: SpamSettingsData): number {
    const seconds = Number(settings.minFillSeconds);
    return (Number.isFinite(seconds) && seconds >= 0 ? seconds : DEFAULT_MIN_FILL_SECONDS) * 1000;
}

/**
 * The answer to a missing or rejected token. Unlike the other bot traps it is an error the visitor sees: a real person gets
 * here with a page opened before the check was switched on, or with an expired token, and must not be told "sent".
 */
export const failedHumanCheck = () => new ForbiddenException('We could not verify that you are not a robot. Please try again.');

/** Answers that say nothing about the visitor: our secret is wrong or Cloudflare could not do the check. */
const CANNOT_VERIFY = ['missing-input-secret', 'invalid-input-secret', 'bad-request', 'internal-error'];

/**
 * True when no human check is configured, or Cloudflare confirms the token the form sent. When the check cannot be performed it
 * throws (503), so a real visitor is told the form failed instead of being shown "sent" while nothing is saved.
 */
export async function passesHumanCheck(settings: SpamSettingsData, token: unknown, ip: string | undefined, logger: Logger): Promise<boolean> {
    if (!humanCheckSiteKey(settings)) {
        if (settings.turnstileEnabled) logger.warn('Turnstile is switched on but the site key or TURNSTILE_SECRET is missing: forms are not checked.');
        return true;
    }
    if (!token || typeof token !== 'string' || !token.trim()) return false;
    try {
        const formData = new URLSearchParams({ secret: turnstileSecret(), response: token.trim() });
        if (ip) formData.append('remoteip', ip);
        const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: formData,
            signal: AbortSignal.timeout(10_000),
        });
        const data = (await response.json()) as { success?: boolean; 'error-codes'?: string[] };
        const broken = (data?.['error-codes'] ?? []).filter((code) => CANNOT_VERIFY.includes(code));
        if (broken.length) throw new Error(broken.join(', '));
        return data?.success === true;
    } catch (err) {
        logger.error(`Turnstile verification error: ${(err as Error).message}`);
        throw new ServiceUnavailableException('The form could not be verified. Please try again later.');
    }
}
