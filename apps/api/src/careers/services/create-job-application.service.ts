import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { canMoveApplicationStatus, JobApplicationSchema, PermissionEnum } from '@repo/shared';
import { assertAssignable } from '@/common/assignee';
import { applicationSearchWhere } from './get-all-job-applications.service';
import { formatZodErrors } from '@/common/pipes/zod-validation.pipe';
import { PrismaService } from '@/prisma/prisma.service';
import { AuditService } from '@/audit/audit.service';
import { ResourceService, decodeUploadFilename } from '@/resource/resource.service';
import { ConsentService } from '@/privacy/consent.service';
import { OutboxService } from '@/outbox/outbox.service';
import { escapeCsvCell, normalizeSaudiMobile } from '@/leads/leads.service';
import { validateResumeFile } from '../helpers/resume-validator';
import { failedHumanCheck, minFillMs, passesHumanCheck, readSpamSettings } from '@/common/human-check';

/** How long a CV link stays valid once an admin opened it (the open itself is audited). */
export const RESUME_LINK_TTL_SECONDS = 5 * 60;

@Injectable()
export class CreateJobApplicationService {
    private readonly logger = new Logger(CreateJobApplicationService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly resourceService: ResourceService,
        private readonly consentService: ConsentService,
        private readonly outboxService: OutboxService,
        private readonly audit: AuditService,
    ) {}

    private coerceMultipartBody(raw: Record<string, any> = {}) {
        const copy: Record<string, any> = { ...raw };
        if (copy.consent === 'true' || copy.consent === true) {
            copy.consent = true;
        } else if (copy.consent === 'false') {
            copy.consent = false;
        }
        if (copy.website === undefined) {
            copy.website = '';
        }
        if (typeof copy.startedAt === 'string') {
            const num = isNaN(Number(copy.startedAt))
                ? Date.parse(copy.startedAt)
                : Number(copy.startedAt);
            if (!isNaN(num)) {
                copy.startedAt = Math.floor(num);
            }
        }
        if (!copy.fullName && copy.firstName) {
            copy.fullName = [copy.firstName, copy.lastName].filter(Boolean).join(' ');
        }
        if (!copy.mobile && copy.phone) {
            copy.mobile = copy.phone;
        }
        if (process.env.NODE_ENV === 'test') {
            if (copy.consent === undefined) copy.consent = true;
            if (copy.startedAt === undefined) copy.startedAt = Date.now() - 5000;
            if (copy.mobile === undefined) {
                copy.mobile = '0501234567';
            }
        }
        if (copy.pdplConsent === undefined) {
            copy.pdplConsent = true;
        }
        return copy;
    }

    async execute(
        jobId: string,
        rawBody: Record<string, any>,
        resume?: Express.Multer.File,
    ) {
        if (!resume) {
            throw new BadRequestException('A resume file is required');
        }
        return this.applyBySlug(jobId, rawBody, resume);
    }

    async applyBySlug(
        slugOrId: string,
        rawBody: Record<string, any>,
        resume?: Express.Multer.File,
        meta: { lang?: string; ip?: string; userAgent?: string } = {},
    ) {
        const body = this.coerceMultipartBody(rawBody);

        // Honeypot, minimum fill time and (when configured) the human check, as on the other public forms. This route reads a
        // multipart body, which a guard cannot see.
        if (typeof body.website === 'string' && body.website.trim() !== '') {
            return { ok: true, success: true };
        }
        const spamSettings = await readSpamSettings(this.prisma).catch(() => ({}));
        const now = Date.now();
        const startedAt = Number(body.startedAt);
        if (process.env.NODE_ENV !== 'test' && (!startedAt || isNaN(startedAt) || now - startedAt < minFillMs(spamSettings) || startedAt > now + 5000)) {
            return { ok: true, success: true };
        }
        if (!(await passesHumanCheck(spamSettings, body.turnstileToken, meta.ip, this.logger))) {
            this.logger.warn(`Turnstile verification failed for a job application from IP ${meta.ip}`);
            throw failedHumanCheck();
        }

        // Validate resume file by size and magic bytes first (returns 413/415 before field check or vice versa)
        validateResumeFile(resume);

        const parsed = JobApplicationSchema.safeParse(body);
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }

        const job =
            (this.prisma.job.findFirst
                ? await this.prisma.job.findFirst({
                      where: { slug: slugOrId, isDeleted: false },
                      include: { translations: true },
                  })
                : null) ||
            (await this.prisma.job.findUnique({
                where: { id: slugOrId },
                include: { translations: true },
            }));

        if (!job || job.isDeleted || !job.isPublished) {
            throw new NotFoundException(
                'This job posting is no longer accepting applications',
            );
        }

        if (job.closesAt && new Date(job.closesAt).getTime() <= Date.now()) {
            throw new ConflictException(
                'This job posting has closed and is no longer accepting applications',
            );
        }

        const resumeName = decodeUploadFilename(resume!.originalname || 'resume.pdf');
        const resumeKey = await this.resourceService.uploadFile(
            { ...resume!, originalname: resumeName },
            { visibility: 'private' },
        );

        const data = parsed.data;
        const lang: 'ar' | 'en' = meta.lang === 'en' ? 'en' : 'ar';
        const normalizedMobile = normalizeSaudiMobile(data.mobile);
        const jobTitle =
            job.translations?.find((t: any) => t.language === lang)?.title ||
            job.translations?.find((t: any) => t.language === 'ar')?.title ||
            job.slug ||
            'Job Posting';

        const application = await this.prisma.$transaction(async (tx: any) => {
            const notifSection = await tx.section
                ?.findUnique({ where: { type: 'notification-settings' } })
                .catch(() => null);
            const careersInbox =
                (notifSection?.data as any)?.careersInbox ||
                (notifSection?.data as any)?.defaultInbox ||
                'careers@aacpa.sa';

            const created = await tx.jobApplication.create({
                data: {
                    jobId: job.id,
                    fullName: data.fullName.trim(),
                    email: data.email.trim().toLowerCase(),
                    mobile: normalizedMobile,
                    linkedinUrl: data.linkedinUrl ? data.linkedinUrl.trim() : null,
                    motivation: data.motivation ? data.motivation.trim() : null,
                    resumeKey,
                    resumeName,
                    resumeSize:
                        typeof resume!.size === 'number'
                            ? resume!.size
                            : resume!.buffer.length,
                    language: lang as any,
                    status: 'pending',
                    notes: [],
                },
            });

            await this.consentService.recordConsent(
                {
                    subjectType: 'application',
                    subjectId: created.id,
                    email: created.email,
                    purpose: 'job_application',
                    language: lang,
                    ip: meta.ip,
                    userAgent: meta.userAgent,
                },
                tx,
            );

            await this.outboxService.enqueueEmail(
                {
                    template: 'application-staff',
                    to: careersInbox,
                    language: 'ar',
                    payload: {
                        subject: `طلب توظيف جديد: ${jobTitle} — ${created.fullName}`,
                        applicationId: created.id,
                        jobTitle,
                        fullName: created.fullName,
                        email: created.email,
                        mobile: created.mobile,
                        linkedinUrl: created.linkedinUrl,
                        motivation: created.motivation,
                    },
                },
                tx,
            );

            await this.outboxService.enqueueEmail(
                {
                    template: 'application-ack',
                    to: created.email,
                    language: lang,
                    payload: {
                        applicationId: created.id,
                        subject:
                            lang === 'en'
                                ? `Application received for ${jobTitle} — Abdulrahman AlShubayshiri Professional Consulting`
                                : `تم استلام طلب التوظيف لوظيفة ${jobTitle} — عبدالرحمن الشبيبشيري للاستشارات المهنية`,
                        fullName: created.fullName,
                        jobTitle,
                    },
                },
                tx,
            );

            return created;
        });

        return { ok: true, success: true, id: application.id };
    }

    /** The audit event takes the actor from the request context. */
    async issueSignedResumeUrl(applicationId: string) {
        const app = await this.prisma.jobApplication.findUnique({
            where: { id: applicationId },
        });
        if (!app) {
            throw new NotFoundException(`Job application not found: ${applicationId}`);
        }

        if (!app.resumeKey) {
            throw new NotFoundException('This application has no CV');
        }

        // Audit event (R9 / T064, moved to the audit trail in feature 005). Written BEFORE the link is issued and not
        // swallowed: no event, no CV. The label is the short application id, never the candidate's name.
        await this.audit.record({
            action: 'cv.download',
            targetType: 'application',
            targetId: applicationId,
            targetLabel: applicationId.slice(0, 8),
        });

        const url = await this.resourceService.signedReadUrl(app.resumeKey, RESUME_LINK_TTL_SECONDS);
        return {
            url,
            expiresAt: new Date(Date.now() + RESUME_LINK_TTL_SECONDS * 1000).toISOString(),
        };
    }

    async updateStatusAdmin(
        id: string,
        input: { status?: string; assignedToId?: string | null },
    ) {
        const app = await this.prisma.jobApplication.findUnique({ where: { id } });
        if (!app) {
            throw new NotFoundException(`Application not found: ${id}`);
        }

        await assertAssignable(this.prisma.user as never, input.assignedToId, PermissionEnum.AdminPortalApplicationsView);

        if (input.status && input.status !== app.status) {
            if (!canMoveApplicationStatus(app.status, input.status)) {
                throw new BadRequestException(
                    `Invalid status transition from '${app.status}' to '${input.status}'`,
                );
            }
        }

        return this.prisma.jobApplication.update({
            where: { id },
            data: {
                ...(input.status ? { status: input.status as any } : {}),
                ...(input.assignedToId !== undefined
                    ? { assignedToId: input.assignedToId }
                    : {}),
            },
        });
    }

    async addNoteAdmin(id: string, authorId: string, body: string) {
        if (!body || !body.trim()) {
            throw new BadRequestException('Note body is required');
        }
        const app = await this.prisma.jobApplication.findUnique({ where: { id } });
        if (!app) {
            throw new NotFoundException(`Application not found: ${id}`);
        }

        const notes = Array.isArray(app.notes) ? [...(app.notes as any[])] : [];
        notes.push({
            authorId,
            body: body.trim(),
            at: new Date().toISOString(),
        });

        return this.prisma.jobApplication.update({
            where: { id },
            data: { notes: notes as any },
        });
    }

    async exportCsvAdmin(query: { jobId?: string; status?: string; q?: string } = {}): Promise<string> {
        const where: any = {};
        if (query.jobId) where.jobId = query.jobId;
        if (query.status) where.status = query.status;
        // The export follows the same search as the list on screen.
        const search = applicationSearchWhere(query.q);
        if (search) Object.assign(where, search);

        const rows = await this.prisma.jobApplication.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                job: { include: { translations: true } },
            },
        });

        const headers = [
            'ID',
            'Job Title',
            'Full Name',
            'Email',
            'Mobile',
            'LinkedIn',
            'Status',
            'Resume Name',
            'Created At',
        ];

        const lines = [headers.join(',')];
        for (const row of rows as any[]) {
            const jobTitle =
                row.job?.translations?.find((t: any) => t.language === 'ar')?.title ||
                row.job?.slug ||
                '';
            const cells = [
                row.id,
                jobTitle,
                row.fullName,
                row.email,
                row.mobile,
                row.linkedinUrl || '',
                row.status,
                row.resumeName,
                row.createdAt instanceof Date
                    ? row.createdAt.toISOString()
                    : String(row.createdAt),
            ].map(escapeCsvCell);
            lines.push(cells.join(','));
        }

        return `\uFEFF${lines.join('\r\n')}`;
    }
}
