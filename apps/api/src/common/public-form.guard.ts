import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '@/prisma/prisma.service';
import { failedHumanCheck, minFillMs, passesHumanCheck, readSpamSettings, type SpamSettingsData } from './human-check';

@Injectable()
export class PublicFormGuard implements CanActivate {
    private readonly logger = new Logger(PublicFormGuard.name);

    constructor(private readonly prisma: PrismaService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const req = context.switchToHttp().getRequest<Request>();
        const body = req.body || {};

        // 1. Honeypot check: website field must be empty or missing
        if (body.website && typeof body.website === 'string' && body.website.trim() !== '') {
            this.logger.warn(`Spam honeypot triggered from IP ${req.ip}`);
            throw new HttpException({ success: true }, HttpStatus.CREATED);
        }

        let settings: SpamSettingsData = {};
        try {
            settings = await readSpamSettings(this.prisma);
        } catch (err) {
            this.logger.warn(`Error checking spam settings: ${(err as Error).message}`);
        }

        // 2. Minimum fill time check: startedAt must be far enough in the past and not in the future
        const now = Date.now();
        const rawStarted = body.startedAt;
        const startedAt =
            typeof rawStarted === 'string' && isNaN(Number(rawStarted))
                ? Date.parse(rawStarted)
                : Number(rawStarted);
        if (!startedAt || isNaN(startedAt) || now - startedAt < minFillMs(settings) || startedAt > now + 5000) {
            this.logger.warn(`Spam fill time threshold triggered from IP ${req.ip} (startedAt=${startedAt}, now=${now})`);
            throw new HttpException({ success: true }, HttpStatus.CREATED);
        }
        body.startedAt = Math.floor(startedAt);

        // 3. Optional Cloudflare Turnstile verification
        if (!(await passesHumanCheck(settings, body.turnstileToken, req.ip, this.logger))) {
            this.logger.warn(`Turnstile verification failed from IP ${req.ip}`);
            throw failedHumanCheck();
        }

        return true;
    }
}
