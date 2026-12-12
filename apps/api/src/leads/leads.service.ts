import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import {
    BulkLeadUpdateSchema,
    type BulkResultModel,
    ContactRequestSchema,
    LeadFollowUpSchema,
    LeadQuerySchema,
    LeadUpdateSchema,
    normalizeMobile,
    PermissionEnum,
    QuoteRequestSchema,
    ServiceQuoteRequestSchema,
} from '@repo/shared';
import { formatZodErrors } from '@/common/pipes/zod-validation.pipe';
import { PrismaService } from '@/prisma/prisma.service';
import { assertAssignable, noteAuthorNames } from '@/common/assignee';
import { ConsentService } from '@/privacy/consent.service';
import { OutboxService } from '@/outbox/outbox.service';
import { AuditService } from '@/audit/audit.service';
import { diffAllowed } from '@/audit/audit-redaction';
import { LeadActivityService, type LeadActor } from './lead-activity.service';
import { recipientLanguage } from '@/email/recipient-language';

export interface RequestClientMeta {
    lang?: string;
    ip?: string;
    userAgent?: string;
}

export function formatEmailRange(range: { min: number; max: number; currency: string }) {
    const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
    return {
        ...range,
        minFormatted: fmt.format(range.min),
        maxFormatted: fmt.format(range.max),
        currencyAr: range.currency === 'SAR' ? 'ر.س' : range.currency,
    };
}

export function normalizeSaudiMobile(mobile: string): string {
    const cleaned = normalizeMobile(mobile.trim());
    // Every accepted Saudi form (05…, 5…, 9665…, 009665…, +9665…) is stored as +9665XXXXXXXX.
    const saudi = /^(?:\+966|00966|966|0)?(5\d{8})$/.exec(cleaned);
    if (saudi) {
        return `+966${saudi[1]}`;
    }
    return cleaned;
}

export function escapeCsvCell(value: unknown): string {
    if (value === null || value === undefined) return '';
    let str = typeof value === 'object' ? JSON.stringify(value) : String(value);
    // Prevent CSV formula injection in Excel, allowing valid international phone numbers
    if (/^[=+\-@\t\r]/.test(str) && !/^\+\d{6,15}$/.test(str)) {
        str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

@Injectable()
export class LeadsService {
    private readonly logger = new Logger(LeadsService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly consentService: ConsentService,
        private readonly outboxService: OutboxService,
        private readonly audit: AuditService,
        private readonly activity: LeadActivityService,
    ) {}

    private async getRecipientsForService(
        service?: { id: string; slug?: string } | null,
        tx: any = this.prisma,
    ): Promise<string[]> {
        const section = await tx.section
            ?.findUnique({ where: { type: 'notification-settings' } })
            .catch(() => null);
        const data = (section?.data as Record<string, any>) ?? {};
        const defaultInbox = data.defaultInbox || 'info@aacpa.sa';
        const serviceMap = (data.serviceRecipients as Record<string, string[]>) ?? {};

        // The admin saves recipients under the service id; the first content wrote them under the slug.
        const own = [service?.id, service?.slug].map((key) => (key ? serviceMap[key] : undefined)).find((list) => Array.isArray(list) && list.length > 0);
        return own ?? [defaultInbox];
    }

    private normalizeGuardFields(rawBody: unknown): unknown {
        if (!rawBody || typeof rawBody !== 'object') return rawBody;
        const copy = { ...(rawBody as Record<string, any>) };
        if (typeof copy.startedAt === 'string') {
            const parsedNum = isNaN(Number(copy.startedAt))
                ? Date.parse(copy.startedAt)
                : Number(copy.startedAt);
            if (!isNaN(parsedNum)) {
                copy.startedAt = Math.floor(parsedNum);
            }
        }
        return copy;
    }

    async submitContact(rawBody: unknown, meta: RequestClientMeta = {}) {
        const parsed = ContactRequestSchema.safeParse(this.normalizeGuardFields(rawBody));
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }

        const data = parsed.data;
        const lang: 'ar' | 'en' = meta.lang === 'en' ? 'en' : 'ar';
        const normalizedMobile = normalizeSaudiMobile(data.mobile);
        // A cached page can still offer a service that has since been deleted: keep the lead, without the service.
        const chosen = data.serviceId
            ? await this.prisma.service.findUnique({ where: { id: data.serviceId }, select: { id: true, slug: true } })
            : null;
        const serviceId = chosen?.id ?? null;

        const lead = await this.prisma.$transaction(async (tx: any) => {
            const recipients = await this.getRecipientsForService(chosen, tx);

            const created = await tx.contact.create({
                data: {
                    fullName: data.fullName.trim(),
                    company: data.company ? data.company.trim() : null,
                    mobile: normalizedMobile,
                    email: data.email.trim().toLowerCase(),
                    serviceId,
                    message: data.message.trim(),
                    source: 'contact',
                    language: lang as any,
                    landingPath: data.landingPath || null,
                    status: 'new',
                    notes: [],
                },
            });

            await this.consentService.recordConsent(
                {
                    subjectType: 'contact',
                    subjectId: created.id,
                    email: created.email,
                    purpose: 'contact_request',
                    language: lang,
                    ip: meta.ip,
                    userAgent: meta.userAgent,
                },
                tx,
            );

            for (const recipient of recipients) {
                const staffLanguage = await recipientLanguage(tx, recipient);
                await this.outboxService.enqueueEmail(
                    {
                        template: 'lead-staff',
                        to: recipient,
                        language: staffLanguage,
                        payload: {
                            subject: staffLanguage === 'en' ? `New enquiry from ${created.fullName}` : `طلب تواصل جديد من ${created.fullName}`,
                            leadId: created.id,
                            fullName: created.fullName,
                            company: created.company,
                            mobile: created.mobile,
                            email: created.email,
                            message: created.message,
                            serviceId: created.serviceId,
                        },
                    },
                    tx,
                );
            }

            await this.outboxService.enqueueEmail(
                {
                    template: 'lead-ack',
                    to: created.email,
                    language: lang,
                    payload: {
                        leadId: created.id,
                        subject:
                            lang === 'en'
                                ? 'We received your inquiry — Abdulrahman AlShubayshiri Professional Consulting'
                                : 'تم استلام استفساركم — عبدالرحمن الشبيبشيري للاستشارات المهنية',
                        fullName: created.fullName,
                    },
                },
                tx,
            );

            return created;
        });

        return { ok: true, success: true, id: lead.id };
    }

    async submitQuote(rawBody: unknown, meta: RequestClientMeta = {}) {
        const parsed = QuoteRequestSchema.safeParse(this.normalizeGuardFields(rawBody));
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }

        const data = parsed.data;
        const lang: 'ar' | 'en' = meta.lang === 'en' ? 'en' : 'ar';
        const normalizedMobile = normalizeSaudiMobile(data.mobile);

        const lead = await this.prisma.$transaction(async (tx: any) => {
            const recipients = await this.getRecipientsForService(null, tx);

            const created = await tx.contact.create({
                data: {
                    fullName: data.fullName.trim(),
                    company: data.company ? data.company.trim() : null,
                    mobile: normalizedMobile,
                    email: data.email.trim().toLowerCase(),
                    source: 'estimator',
                    estimatorAnswers: data.answers as any,
                    estimatedRange: data.range as any,
                    language: lang as any,
                    landingPath: data.landingPath || null,
                    status: 'new',
                    notes: [],
                },
            });

            await this.consentService.recordConsent(
                {
                    subjectType: 'quote',
                    subjectId: created.id,
                    email: created.email,
                    purpose: 'quote_request',
                    language: lang,
                    ip: meta.ip,
                    userAgent: meta.userAgent,
                },
                tx,
            );

            const emailRange = formatEmailRange(data.range);

            for (const recipient of recipients) {
                const staffLanguage = await recipientLanguage(tx, recipient);
                await this.outboxService.enqueueEmail(
                    {
                        template: 'quote-staff',
                        to: recipient,
                        language: staffLanguage,
                        payload: {
                            subject: staffLanguage === 'en' ? `New estimator quote request from ${created.fullName}` : `طلب عرض سعر جديد من الحاسبة التقديرية — ${created.fullName}`,
                            leadId: created.id,
                            fullName: created.fullName,
                            company: created.company,
                            mobile: created.mobile,
                            email: created.email,
                            answers: data.answers,
                            range: emailRange,
                        },
                    },
                    tx,
                );
            }

            await this.outboxService.enqueueEmail(
                {
                    template: 'quote-ack',
                    to: created.email,
                    language: lang,
                    payload: {
                        leadId: created.id,
                        subject:
                            lang === 'en'
                                ? 'Your fee estimate & quote request — Abdulrahman AlShubayshiri Professional Consulting'
                                : 'تقدير الأتعاب وطلب عرض السعر — عبدالرحمن الشبيبشيري للاستشارات المهنية',
                        fullName: created.fullName,
                        range: emailRange,
                    },
                },
                tx,
            );

            return created;
        });

        return { ok: true, success: true, id: lead.id };
    }

    /** The "get a quote" popup: a lead for the chosen service, a notice to that service's inbox and a receipt to the visitor. */
    async submitServiceQuote(rawBody: unknown, meta: RequestClientMeta = {}) {
        const parsed = ServiceQuoteRequestSchema.safeParse(this.normalizeGuardFields(rawBody));
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }

        const data = parsed.data;
        const lang: 'ar' | 'en' = meta.lang === 'en' ? 'en' : 'ar';
        // A cached page can still offer a service that has since been deleted: keep the lead, without the service.
        const service = await this.prisma.service.findUnique({
            where: { id: data.serviceId },
            select: { id: true, slug: true, translations: { select: { language: true, title: true } } },
        });
        const serviceTitle = (language: 'ar' | 'en') =>
            service?.translations?.find((t: any) => t.language === language)?.title ||
            service?.translations?.[0]?.title ||
            service?.slug ||
            '';

        const lead = await this.prisma.$transaction(async (tx: any) => {
            const recipients = await this.getRecipientsForService(service, tx);

            const created = await tx.contact.create({
                data: {
                    fullName: data.fullName.trim(),
                    company: data.company ? data.company.trim() : null,
                    mobile: normalizeSaudiMobile(data.mobile),
                    email: data.email.trim().toLowerCase(),
                    serviceId: service?.id ?? null,
                    message: data.message?.trim() || null,
                    source: 'quote',
                    language: lang as any,
                    landingPath: data.landingPath || null,
                    status: 'new',
                    notes: [],
                },
            });

            await this.consentService.recordConsent(
                {
                    subjectType: 'quote',
                    subjectId: created.id,
                    email: created.email,
                    purpose: 'quote_request',
                    language: lang,
                    ip: meta.ip,
                    userAgent: meta.userAgent,
                },
                tx,
            );

            for (const recipient of recipients) {
                const staffLanguage = await recipientLanguage(tx, recipient);
                await this.outboxService.enqueueEmail(
                    {
                        template: 'quote-request-staff',
                        to: recipient,
                        language: staffLanguage,
                        payload: {
                            subject: staffLanguage === 'en' ? `New quote request from ${created.fullName}` : `طلب عرض سعر جديد من ${created.fullName}`,
                            leadId: created.id,
                            fullName: created.fullName,
                            company: created.company,
                            mobile: created.mobile,
                            email: created.email,
                            service: serviceTitle('ar'),
                            message: created.message,
                        },
                    },
                    tx,
                );
            }

            await this.outboxService.enqueueEmail(
                {
                    template: 'quote-request-ack',
                    to: created.email,
                    language: lang,
                    payload: {
                        leadId: created.id,
                        subject:
                            lang === 'en'
                                ? 'We received your quote request — Abdulrahman AlShubayshiri Professional Consulting'
                                : 'تم استلام طلب عرض السعر — عبدالرحمن الشبيبشيري للاستشارات المهنية',
                        fullName: created.fullName,
                        service: serviceTitle(lang),
                    },
                },
                tx,
            );

            return created;
        });

        return { ok: true, success: true, id: lead.id };
    }

    private buildAdminWhere(rawQuery: Record<string, any> = {}) {
        const parsed = LeadQuerySchema.safeParse(rawQuery);
        if (!parsed.success) {
            throw new BadRequestException({
                message: 'Invalid query parameters',
                errors: parsed.error.issues,
            });
        }
        const query = parsed.data;

        const where: any = { isDeleted: false };

        if (Array.isArray(query.status) && query.status.length > 0) {
            where.status = { in: query.status };
        }

        if (Array.isArray(query.source) && query.source.length > 0) {
            where.source = { in: query.source };
        }

        if (query.serviceId) {
            where.serviceId = query.serviceId;
        }
        if (query.assignedToId) {
            where.assignedToId = query.assignedToId;
        }
        if (query.from || query.to) {
            where.createdAt = {};
            if (query.from) where.createdAt.gte = new Date(query.from);
            // A plain date includes that whole day (the admin's "to" filter picks days, not instants).
            if (query.to) {
                where.createdAt.lte = /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? new Date(`${query.to}T23:59:59.999Z`) : new Date(query.to);
            }
        }
        if (query.q && String(query.q).trim()) {
            const q = String(query.q).trim();
            // Mobiles are stored as +9665…; "0551234567" or "00966…" must still find them (ADM-35).
            const local = q.replace(/\D/g, '').replace(/^(?:00966|966|0)/, '');
            where.OR = [
                { fullName: { contains: q } },
                { email: { contains: q } },
                { mobile: { contains: q } },
                { company: { contains: q } },
                ...(local.length >= 4 ? [{ mobile: { contains: local } }] : []),
            ];
        }

        return { where, query };
    }

    /** The admin reads the service as `{ id, title: { ar, en } }` (`LeadAdminSchema`). */
    private withServiceTitle(lead: any) {
        if (!lead?.service) return lead;
        const title = (language: string) => lead.service.translations?.find((t: any) => t.language === language)?.title ?? '';
        return { ...lead, service: { id: lead.service.id, title: { ar: title('ar'), en: title('en') } } };
    }

    async listAdmin(rawQuery: Record<string, any> = {}) {
        const { where, query } = this.buildAdminWhere(rawQuery);
        const pageNumber = Number(query.pageNumber) > 0 ? Number(query.pageNumber) : 1;
        const pageSize = Number(query.pageSize) > 0 ? Number(query.pageSize) : 20;

        const [items, total] = await Promise.all([
            this.prisma.contact.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (pageNumber - 1) * pageSize,
                take: pageSize,
                include: {
                    service: { include: { translations: true } },
                    assignedTo: { select: { id: true, username: true, email: true } },
                },
            }),
            this.prisma.contact.count({ where }),
        ]);

        return {
            items: items.map((item: any) => this.withServiceTitle(item)),
            total,
            pageNumber,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
        };
    }

    async getByIdAdmin(id: string) {
        const lead = await this.prisma.contact.findUnique({
            where: { id },
            include: {
                service: { include: { translations: true } },
                assignedTo: { select: { id: true, username: true, email: true } },
            },
        });

        if (!lead || lead.isDeleted) {
            throw new NotFoundException(`Lead not found: ${id}`);
        }

        const consentRecord = await this.prisma.consentRecord.findFirst({
            where: {
                subjectId: id,
                subjectType: { in: ['contact', 'quote'] as any },
            },
            orderBy: { consentedAt: 'desc' },
        });

        const notes = (Array.isArray(lead.notes) ? lead.notes : []) as { authorId?: string }[];
        const names = await noteAuthorNames(this.prisma.user as never, notes);
        return {
            ...this.withServiceTitle(lead),
            notes: notes.map((note) => ({ ...note, authorName: note.authorId ? names[note.authorId] : undefined })),
            consentRecord: consentRecord
                ? {
                      ipHash: consentRecord.ipHash,
                      policyVersion: consentRecord.policyVersion,
                      consentedAt: consentRecord.consentedAt,
                      userAgent: consentRecord.userAgent,
                  }
                : null,
        };
    }

    async updateAdmin(id: string, rawBody: unknown, userId?: string) {
        const parsed = LeadUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            throw new BadRequestException({
                message: 'Invalid lead update payload',
                errors: parsed.error.issues,
            });
        }

        const existing = await this.prisma.contact.findUnique({ where: { id } });
        if (!existing || existing.isDeleted) {
            throw new NotFoundException(`Lead not found: ${id}`);
        }
        await assertAssignable(this.prisma.user as never, parsed.data.assignedToId, PermissionEnum.AdminPortalLeadsView);

        const actor = await this.activity.actorFor(userId);
        return this.applyChange(id, parsed.data, actor);
    }

    /** One lead's status and/or assignee, its history and its audit event, all or nothing. */
    private async applyChange(id: string, change: { status?: string; assignedToId?: string | null }, actor: LeadActor) {
        return this.prisma.$transaction(async (tx: any) => {
            await tx.$queryRaw`SELECT id FROM contacts WHERE id = ${id} FOR UPDATE`;
            const before = await tx.contact.findUnique({ where: { id } });
            if (!before || before.isDeleted) {
                throw new NotFoundException(`Lead not found: ${id}`);
            }
            // The row is read before the update: some test doubles change it in place.
            const from = { status: before.status, assignedToId: before.assignedToId };

            const updated = await tx.contact.update({
                where: { id },
                data: {
                    ...(change.status !== undefined ? { status: change.status as any } : {}),
                    ...(change.assignedToId !== undefined ? { assignedToId: change.assignedToId } : {}),
                },
            });

            const to = { status: updated.status, assignedToId: updated.assignedToId };
            if (from.status !== to.status) {
                await this.activity.log(actor, { leadId: id, type: 'status', from: from.status, to: to.status }, tx);
            }
            if (from.assignedToId !== to.assignedToId) {
                await this.activity.log(actor, { leadId: id, type: 'assignment', from: from.assignedToId, to: to.assignedToId }, tx);
            }
            await this.audit.record(
                { action: 'lead.update', targetType: 'lead', targetId: id, changes: diffAllowed('lead', from, to) },
                tx,
            );
            return updated;
        });
    }

    /** Status and/or assignee for several leads. Each succeeds or fails on its own (feature 005, FR-024). */
    async bulkUpdateAdmin(rawBody: unknown, userId?: string): Promise<BulkResultModel> {
        const parsed = BulkLeadUpdateSchema.safeParse(rawBody);
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }
        const { ids, status, assignedToId } = parsed.data;
        await assertAssignable(this.prisma.user as never, assignedToId, PermissionEnum.AdminPortalLeadsView);
        const actor = await this.activity.actorFor(userId);

        const results: BulkResultModel['results'] = [];
        for (const id of ids) {
            try {
                await this.applyChange(id, { status, assignedToId }, actor);
                results.push({ id, ok: true });
            } catch (err) {
                const gone = err instanceof NotFoundException;
                if (!gone) this.logger.error(`Bulk update of lead ${id} failed: ${(err as Error).message}`);
                results.push({ id, ok: false, error: gone ? 'It no longer exists' : 'It could not be updated' });
            }
        }

        const updated = results.filter((r) => r.ok).map((r) => r.id);
        await this.audit.record({
            action: 'lead.bulk_update',
            targetType: 'lead',
            targetId: null,
            meta: {
                count: updated.length,
                ids: updated,
                ...(status !== undefined ? { status } : {}),
                ...(assignedToId !== undefined ? { assignedToId } : {}),
            },
        });
        return { results };
    }

    listActivityAdmin(id: string) {
        return this.activity.listForLead(id);
    }

    /** The admin's own WhatsApp or email program sends the message: only the fact that it was opened is kept (FR-027). */
    async logFollowUp(id: string, rawBody: unknown, userId?: string): Promise<void> {
        const parsed = LeadFollowUpSchema.safeParse(rawBody);
        if (!parsed.success) {
            throw new BadRequestException({
                statusCode: 400,
                message: 'Validation failed',
                errors: formatZodErrors(parsed.error.issues),
            });
        }
        const lead = await this.prisma.contact.findUnique({ where: { id }, select: { isDeleted: true } });
        if (!lead || lead.isDeleted) {
            throw new NotFoundException(`Lead not found: ${id}`);
        }
        const actor = await this.activity.actorFor(userId);
        await this.activity.log(actor, { leadId: id, type: 'follow_up', to: parsed.data.channel });
    }

    async addNoteAdmin(id: string, authorId: string, body: string) {
        if (!body || !body.trim()) {
            throw new BadRequestException('Note body cannot be empty');
        }
        const actor = await this.activity.actorFor(authorId);

        return this.prisma.$transaction(async (tx: any) => {
            await tx.$queryRaw`SELECT id FROM contacts WHERE id = ${id} FOR UPDATE`;

            const existing = await tx.contact.findUnique({ where: { id } });
            if (!existing || existing.isDeleted) {
                throw new NotFoundException(`Lead not found: ${id}`);
            }

            const currentNotes = Array.isArray(existing.notes) ? [...(existing.notes as any[])] : [];
            const at = new Date();
            currentNotes.push({
                authorId,
                body: body.trim(),
                at: at.toISOString(),
            });

            const updated = await tx.contact.update({
                where: { id },
                data: {
                    notes: currentNotes as any,
                },
            });
            await this.activity.log(actor, { leadId: id, type: 'note', at }, tx);
            await this.audit.record({ action: 'lead.update', targetType: 'lead', targetId: id, meta: { note: true } }, tx);
            return updated;
        });
    }

    async exportCsvAdmin(rawQuery: Record<string, any> = {}): Promise<string> {
        const { where } = this.buildAdminWhere(rawQuery);
        const rows = await this.prisma.contact.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                service: { include: { translations: true } },
                assignedTo: { select: { id: true, username: true } },
            },
        });

        const headers = [
            'ID',
            'Full Name',
            'Company',
            'Mobile',
            'Email',
            'Source',
            'Status',
            'Service',
            'Message',
            'Language',
            'Created At',
        ];

        const lines = [headers.join(',')];
        for (const row of rows as any[]) {
            const serviceTitle =
                row.service?.translations?.find((t: any) => t.language === 'ar')?.title ||
                row.service?.slug ||
                '';
            const cells = [
                row.id,
                row.fullName,
                row.company || '',
                row.mobile,
                row.email,
                row.source,
                row.status,
                serviceTitle,
                row.message || '',
                row.language,
                row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
            ].map(escapeCsvCell);
            lines.push(cells.join(','));
        }

        // Prefix UTF-8 BOM so Excel opens Arabic characters cleanly
        return `\uFEFF${lines.join('\r\n')}`;
    }
}
