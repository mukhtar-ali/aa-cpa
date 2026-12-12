import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Handlebars from 'handlebars';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
    LeadQuerySchema,
    LeadSourceSchema,
    LeadStatusSchema,
} from '@repo/shared';
import { LeadsService, escapeCsvCell, formatEmailRange, normalizeSaudiMobile } from './leads.service';
import { ConsentService } from '@/privacy/consent.service';
import { OutboxService } from '@/outbox/outbox.service';

describe('LeadsService', () => {
    let service: LeadsService;
    let prisma: any;
    let consentService: ConsentService;
    let outboxService: OutboxService;

    beforeEach(() => {
        prisma = {
            $transaction: jest.fn().mockImplementation(async (fn: any) => fn(prisma)),
            $queryRaw: jest.fn().mockResolvedValue([]),
            section: {
                findUnique: jest.fn().mockImplementation(({ where }: any) => {
                    if (where.type === 'notification-settings') {
                        return Promise.resolve({
                            type: 'notification-settings',
                            data: {
                                defaultInbox: 'info@cpa.sa',
                                serviceRecipients: {
                                    'srv-zakat': ['zakat@cpa.sa', 'partner@cpa.sa'],
                                },
                                careersInbox: 'careers@cpa.sa',
                                retentionMonths: 12,
                            },
                        });
                    }
                    if (where.type === 'legal-privacy') {
                        return Promise.resolve({
                            type: 'legal-privacy',
                            data: { version: '1.2' },
                        });
                    }
                    return Promise.resolve(null);
                }),
            },
            service: {
                findUnique: jest.fn().mockImplementation(({ where }: any) =>
                    Promise.resolve(where.id === 'srv-zakat' ? { id: where.id } : null),
                ),
            },
            contact: {
                create: jest.fn().mockImplementation(({ data }: any) =>
                    Promise.resolve({ id: 'lead-1', createdAt: new Date(), updatedAt: new Date(), ...data }),
                ),
                findMany: jest.fn().mockResolvedValue([]),
                count: jest.fn().mockResolvedValue(0),
                findUnique: jest.fn(),
                update: jest.fn(),
            },
            consentRecord: {
                create: jest.fn().mockImplementation(({ data }: any) =>
                    Promise.resolve({ id: 'consent-1', ...data }),
                ),
                findFirst: jest.fn().mockResolvedValue(null),
            },
            emailOutbox: {
                create: jest.fn().mockImplementation(({ data }: any) =>
                    Promise.resolve({ id: 'out-1', ...data }),
                ),
            },
        };

        consentService = new ConsentService(prisma);
        outboxService = new OutboxService(prisma);
        service = new LeadsService(
            prisma,
            consentService,
            outboxService,
            { record: jest.fn() } as never,
            { actorFor: jest.fn().mockResolvedValue({ id: 'admin-1', name: 'Admin' }), log: jest.fn() } as never,
        );
    });

    it('creates a contact lead, consent record, and outbox emails in one transaction and normalizes Saudi mobile', async () => {
        const startedAt = new Date(Date.now() - 10_000).toISOString();
        const res = await service.submitContact(
            {
                fullName: 'عبدالله القحطاني',
                company: 'شركة البناء',
                mobile: '0551234567',
                email: 'abdullah@example.com',
                serviceId: 'srv-zakat',
                message: 'نرغب في عرض سعر لخدمات الزكاة والضريبة لعام 2026',
                landingPath: '/ar/contact',
                consent: true,
                website: '',
                startedAt,
            },
            { lang: 'ar', ip: '1.2.3.4', userAgent: 'Jest' },
        );

        expect(res).toEqual({ ok: true, success: true, id: 'lead-1' });
        expect(prisma.contact.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                fullName: 'عبدالله القحطاني',
                mobile: '+966551234567',
                email: 'abdullah@example.com',
                serviceId: 'srv-zakat',
                source: 'contact',
                status: 'new',
                language: 'ar',
            }),
        });
        expect(prisma.consentRecord.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                subjectType: 'contact',
                subjectId: 'lead-1',
                policyVersion: '1.2',
            }),
        });
        // 2 staff recipients for srv-zakat + 1 client ack = 3 outbox emails
        expect(prisma.emailOutbox.create).toHaveBeenCalledTimes(3);
    });

    it('also finds recipients saved under the service slug', async () => {
        prisma.section.findUnique.mockResolvedValue({ data: { defaultInbox: 'info@cpa.sa', serviceRecipients: { audit: ['audit@cpa.sa'] } } });
        prisma.service.findUnique.mockResolvedValue({ id: 'srv-audit', slug: 'audit' });
        await service.submitContact(
            { fullName: 'Test User', mobile: '0551234567', email: 'test@example.com', serviceId: 'srv-audit', message: 'A message long enough to pass', consent: true, website: '', startedAt: Date.now() - 10_000 },
            { lang: 'en' },
        );
        expect(prisma.emailOutbox.create.mock.calls[0][0].data.to).toBe('audit@cpa.sa');
    });

    it('keeps the lead when the chosen service no longer exists', async () => {
        await service.submitContact(
            {
                fullName: 'Test User',
                mobile: '0551234567',
                email: 'test@example.com',
                serviceId: 'deleted-service',
                message: 'A message long enough to pass',
                consent: true,
                website: '',
                startedAt: Date.now() - 10_000,
            },
            { lang: 'en' },
        );
        expect(prisma.contact.create).toHaveBeenCalledWith({ data: expect.objectContaining({ serviceId: null }) });
    });

    it('accepts spaced and Arabic-Indic mobile numbers and stores the normalized value', async () => {
        await service.submitContact(
            {
                fullName: 'Sara Ali',
                mobile: '055 123 4567',
                email: 'sara@example.com',
                message: 'Please send details on audit services',
                consent: true,
                website: '',
                startedAt: Date.now() - 10_000,
            },
            { lang: 'en' },
        );
        expect(prisma.contact.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ mobile: '+966551234567' }),
        });

        await service.submitContact(
            {
                fullName: 'سارة علي',
                mobile: '٠٥٥١٢٣٤٥٦٧',
                email: 'sara2@example.com',
                message: 'نرغب في الاستفسار عن خدمات المراجعة',
                consent: true,
                website: '',
                startedAt: Date.now() - 10_000,
            },
            { lang: 'ar' },
        );
        expect(prisma.contact.create).toHaveBeenLastCalledWith({
            data: expect.objectContaining({ mobile: '+966551234567' }),
        });
    });

    it('saves English contact submissions with language "en" and queues the English receipt template (lead-ack.en.hbs)', async () => {
        await service.submitContact(
            {
                fullName: 'Jane Smith',
                mobile: '055 123 4567',
                email: 'jane@example.com',
                message: 'Looking for an annual audit proposal for our Riyadh office',
                consent: true,
                website: '',
                startedAt: Date.now() - 10_000,
            },
            { lang: 'en', ip: '1.2.3.4', userAgent: 'Jest' },
        );

        expect(prisma.contact.create).toHaveBeenCalledWith({
            data: expect.objectContaining({ language: 'en' }),
        });
        const outboxRows = prisma.emailOutbox.create.mock.calls.map(([call]: any) => call.data);
        const ack = outboxRows.find((row: any) => row.template === 'lead-ack');
        expect(ack).toMatchObject({
            template: 'lead-ack',
            language: 'en',
            to: 'jane@example.com',
        });
        expect(existsSync(join(__dirname, '../../public/templates', `${ack.template}.${ack.language}.hbs`))).toBe(true);
    });

    it('returns structured field errors with zod issue codes on validation failure', async () => {
        let thrown: BadRequestException | undefined;
        try {
            await service.submitContact(
                {
                    fullName: 'a'.repeat(101),
                    mobile: '0551234567',
                    email: 'not-an-email',
                    message: 'short',
                    consent: true,
                    website: '',
                    startedAt: Date.now() - 10_000,
                },
                { lang: 'en' },
            );
        } catch (err) {
            thrown = err as BadRequestException;
        }
        expect(thrown).toBeInstanceOf(BadRequestException);
        const res = thrown!.getResponse() as { errors: Array<{ field: string; message: string; code: string }> };
        expect(res.errors).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ field: 'fullName', code: 'too_big' }),
                expect.objectContaining({ field: 'email', code: 'invalid_format' }),
                expect.objectContaining({ field: 'message', code: 'too_small' }),
            ]),
        );
    });

    describe('quote requests from the website popup', () => {
        const request = (extra: Record<string, unknown> = {}) => ({
            fullName: 'عبدالله القحطاني',
            mobile: '0551234567',
            email: 'Abdullah@Example.com',
            serviceId: 'srv-zakat',
            consent: true,
            website: '',
            startedAt: Date.now() - 10_000,
            landingPath: '/ar',
            ...extra,
        });
        const emails = () => prisma.emailOutbox.create.mock.calls.map(([call]: any) => call.data);

        beforeEach(() => {
            prisma.service.findUnique.mockImplementation(({ where }: any) =>
                Promise.resolve(
                    where.id === 'srv-zakat'
                        ? { id: where.id, slug: 'zakat', translations: [{ language: 'ar', title: 'الزكاة' }, { language: 'en', title: 'Zakat' }] }
                        : null,
                ),
            );
        });

        it('saves a quote lead for the chosen service, with consent, without needing a message', async () => {
            await expect(service.submitServiceQuote(request(), { lang: 'en' })).resolves.toEqual({ ok: true, success: true, id: 'lead-1' });
            expect(prisma.contact.create).toHaveBeenCalledWith({
                data: expect.objectContaining({ source: 'quote', serviceId: 'srv-zakat', message: null, email: 'abdullah@example.com', mobile: '+966551234567', status: 'new' }),
            });
            expect(prisma.consentRecord.create).toHaveBeenCalledWith({ data: expect.objectContaining({ subjectType: 'quote', purpose: 'quote_request' }) });
        });

        it('tells the inbox of that service which service was asked for, and answers the visitor in their language', async () => {
            await service.submitServiceQuote(request({ message: ' Need it before March ' }), { lang: 'en' });
            const sent = emails();
            expect(sent.map((e: any) => [e.template, e.to, e.language])).toEqual([
                ['quote-request-staff', 'zakat@cpa.sa', 'ar'],
                ['quote-request-staff', 'partner@cpa.sa', 'ar'],
                ['quote-request-ack', 'abdullah@example.com', 'en'],
            ]);
            expect(sent[0].payload).toMatchObject({ service: 'الزكاة', message: 'Need it before March' });
            expect(sent[2].payload).toMatchObject({ service: 'Zakat' });
        });

        it('keeps the request when the service has been deleted since the page was loaded', async () => {
            await service.submitServiceQuote(request({ serviceId: 'gone' }), { lang: 'ar' });
            expect(prisma.contact.create).toHaveBeenCalledWith({ data: expect.objectContaining({ serviceId: null }) });
            expect(emails()[0].to).toBe('info@cpa.sa');
        });

        it('refuses a request without a service or consent', async () => {
            await expect(service.submitServiceQuote(request({ serviceId: '' }), { lang: 'ar' })).rejects.toThrow(BadRequestException);
            await expect(service.submitServiceQuote(request({ consent: false }), { lang: 'ar' })).rejects.toThrow(BadRequestException);
            expect(prisma.contact.create).not.toHaveBeenCalled();
        });

        it('has every email it queues as a template in both languages', async () => {
            await service.submitServiceQuote(request(), { lang: 'ar' });
            for (const { template } of emails()) {
                for (const lang of ['ar', 'en']) expect(existsSync(join(__dirname, '../../public/templates', `${template}.${lang}.hbs`))).toBe(true);
            }
        });
    });

    it('returns the service of a lead as a title in both languages', async () => {
        prisma.contact.findMany.mockResolvedValue([
            { id: 'l1', service: { id: 's1', slug: 'zakat', translations: [{ language: 'ar', title: 'الزكاة' }] } },
            { id: 'l2', service: null },
        ]);
        const { items } = await service.listAdmin({});
        expect(items.map((i: any) => i.service)).toEqual([{ id: 's1', title: { ar: 'الزكاة', en: '' } }, null]);
    });

    it('rejects invalid payload with BadRequestException', async () => {
        await expect(
            service.submitContact(
                {
                    fullName: '',
                    mobile: 'invalid',
                    email: 'not-an-email',
                    message: 'short',
                    consent: true,
                    website: '',
                    startedAt: new Date(Date.now() - 10_000).toISOString(),
                } as any,
                { lang: 'ar' },
            ),
        ).rejects.toThrow(BadRequestException);
    });

    describe('normalizeSaudiMobile', () => {
        it.each(['0551234567', '551234567', '966551234567', '00966551234567', '+966551234567', '055 123 4567', '٠٥٥١٢٣٤٥٦٧'])(
            'stores %s as +966551234567',
            (input) => {
                expect(normalizeSaudiMobile(input)).toBe('+966551234567');
            },
        );

        it('keeps other international numbers as typed', () => {
            expect(normalizeSaudiMobile('+971501234567')).toBe('+971501234567');
        });
    });

    describe('Fix 1 - escapeCsvCell formula guard and phone preservation', () => {
        it('preserves strict international phone numbers without prefixing', () => {
            expect(escapeCsvCell('+966501234567')).toBe('+966501234567');
        });

        it('prefixes values starting with formula trigger characters', () => {
            expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
            expect(escapeCsvCell('@x')).toBe("'@x");
            expect(escapeCsvCell('-1+2')).toBe("'-1+2");
            expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
            expect(escapeCsvCell('+12')).toBe("'+12");
        });

        it('handles null, undefined, and object cases', () => {
            expect(escapeCsvCell(null)).toBe('');
            expect(escapeCsvCell(undefined)).toBe('');
            expect(escapeCsvCell({ a: 1 })).toBe('"{""a"":1}"');
        });

        it('quotes cells containing commas, quotes, or newlines', () => {
            expect(escapeCsvCell('hello,world')).toBe('"hello,world"');
            expect(escapeCsvCell('hello"world')).toBe('"hello""world"');
            expect(escapeCsvCell('hello\nworld')).toBe('"hello\nworld"');
            expect(escapeCsvCell('+966501234567, extra')).toBe("\"'+966501234567, extra\"");
        });
    });

    describe('Fix 2 - buildAdminWhere validation in listAdmin and exportCsvAdmin', () => {
        it('throws BadRequestException on invalid status in listAdmin', async () => {
            await expect(service.listAdmin({ status: 'invalid_status' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid source in listAdmin', async () => {
            await expect(service.listAdmin({ source: 'invalid_source' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid from date in listAdmin', async () => {
            await expect(service.listAdmin({ from: 'not-a-date' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid to date in listAdmin', async () => {
            await expect(service.listAdmin({ to: 'invalid-date' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid status in exportCsvAdmin', async () => {
            await expect(service.exportCsvAdmin({ status: 'invalid_status' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid source in exportCsvAdmin', async () => {
            await expect(service.exportCsvAdmin({ source: 'invalid_source' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid from date in exportCsvAdmin', async () => {
            await expect(service.exportCsvAdmin({ from: 'not-a-date' })).rejects.toThrow(BadRequestException);
        });

        it('throws BadRequestException on invalid to date in exportCsvAdmin', async () => {
            await expect(service.exportCsvAdmin({ to: 'invalid-date' })).rejects.toThrow(BadRequestException);
        });

        it('builds { in: [...] } for valid CSV status=NEW,CONTACTED', async () => {
            await service.listAdmin({ status: 'NEW,CONTACTED' });
            expect(prisma.contact.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: { in: ['new', 'contacted'] },
                    }),
                }),
            );
        });

        it('builds { in: [...] } for valid CSV status=new,contacted', async () => {
            await service.listAdmin({ status: 'new,contacted' });
            expect(prisma.contact.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: { in: ['new', 'contacted'] },
                    }),
                }),
            );
        });
    });

    describe('Fix 3 - addNoteAdmin row lock, isolation, and note appending', () => {
        it('persists two sequential notes where second sees the first note via the tx mock', async () => {
            const contactRecord: any = {
                id: 'lead-1',
                notes: [],
                isDeleted: false,
            };

            prisma.contact.findUnique = jest.fn().mockImplementation(async () => ({ ...contactRecord }));
            prisma.contact.update = jest.fn().mockImplementation(async ({ data }: any) => {
                contactRecord.notes = data.notes;
                return { ...contactRecord };
            });

            const res1 = await service.addNoteAdmin('lead-1', 'admin-1', 'First note');
            expect(res1.notes).toHaveLength(1);
            expect(res1.notes[0]).toMatchObject({
                authorId: 'admin-1',
                body: 'First note',
            });

            const res2 = await service.addNoteAdmin('lead-1', 'admin-2', 'Second note');
            expect(res2.notes).toHaveLength(2);
            expect(res2.notes[0]).toMatchObject({
                authorId: 'admin-1',
                body: 'First note',
            });
            expect(res2.notes[1]).toMatchObject({
                authorId: 'admin-2',
                body: 'Second note',
            });
        });

        it('runs the row lock query before updating', async () => {
            const contactRecord: any = {
                id: 'lead-1',
                notes: [],
                isDeleted: false,
            };
            prisma.contact.findUnique = jest.fn().mockImplementation(async () => ({ ...contactRecord }));
            prisma.contact.update = jest.fn().mockImplementation(async ({ data }: any) => {
                contactRecord.notes = data.notes;
                return { ...contactRecord };
            });

            await service.addNoteAdmin('lead-1', 'admin-1', 'Test lock');

            expect(prisma.$queryRaw).toHaveBeenCalled();
            const lockCallOrder = (prisma.$queryRaw as jest.Mock).mock.invocationCallOrder[0];
            const updateCallOrder = (prisma.contact.update as jest.Mock).mock.invocationCallOrder[0];
            expect(lockCallOrder).toBeLessThan(updateCallOrder);
        });

        it('throws NotFoundException when lead is not found or isDeleted', async () => {
            prisma.contact.findUnique = jest.fn().mockResolvedValue(null);
            await expect(service.addNoteAdmin('non-existent', 'admin-1', 'Note')).rejects.toThrow(NotFoundException);

            prisma.contact.findUnique = jest.fn().mockResolvedValue({ id: 'lead-del', isDeleted: true });
            await expect(service.addNoteAdmin('lead-del', 'admin-1', 'Note')).rejects.toThrow(NotFoundException);
        });

        it('throws BadRequestException when note body is empty or whitespace only', async () => {
            await expect(service.addNoteAdmin('lead-1', 'admin-1', '')).rejects.toThrow(BadRequestException);
            await expect(service.addNoteAdmin('lead-1', 'admin-1', '   ')).rejects.toThrow(BadRequestException);
        });
    });

    describe('Scope case-insensitivity to admin query only', () => {
        it('rejects uppercase status in LeadStatusSchema.safeParse', () => {
            expect(LeadStatusSchema.safeParse('NEW').success).toBe(false);
            expect(LeadStatusSchema.safeParse('new').success).toBe(true);
        });

        it('rejects uppercase source in LeadSourceSchema.safeParse', () => {
            expect(LeadSourceSchema.safeParse('CONTACT').success).toBe(false);
            expect(LeadSourceSchema.safeParse('contact').success).toBe(true);
        });

        it('accepts case-insensitive status and source in LeadQuerySchema', () => {
            const parsed = LeadQuerySchema.parse({
                status: 'NEW,contacted',
                source: 'CONTACT,estimator',
            });
            expect(parsed.status).toEqual(['new', 'contacted']);
            expect(parsed.source).toEqual(['contact', 'estimator']);
        });

        it('rejects uppercase status in updateAdmin write path', async () => {
            await expect(service.updateAdmin('lead-1', { status: 'NEW' })).rejects.toThrow(BadRequestException);
        });
    });

    describe('assignedTo select uses username instead of name', () => {
        it('selects username on assignedTo in listAdmin', async () => {
            await service.listAdmin({});
            expect(prisma.contact.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    include: expect.objectContaining({
                        assignedTo: { select: { id: true, username: true, email: true } },
                    }),
                }),
            );
        });

        it('selects username on assignedTo in getByIdAdmin', async () => {
            prisma.contact.findUnique = jest.fn().mockResolvedValue({
                id: 'lead-1',
                notes: [],
                isDeleted: false,
            });
            await service.getByIdAdmin('lead-1');
            expect(prisma.contact.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: 'lead-1' },
                    include: expect.objectContaining({
                        assignedTo: { select: { id: true, username: true, email: true } },
                    }),
                }),
            );
        });

        it('selects username on assignedTo in exportCsvAdmin', async () => {
            await service.exportCsvAdmin({});
            expect(prisma.contact.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    include: expect.objectContaining({
                        assignedTo: { select: { id: true, username: true } },
                    }),
                }),
            );
        });
    });

    describe('estimator quote email range formatting (AR & EN)', () => {
        it('renders Arabic quote templates low-to-high with bidi-isolated numbers and English templates with SAR', () => {
            const range = formatEmailRange({ min: 10000, max: 20000, currency: 'SAR' });
            expect(range).toMatchObject({ minFormatted: '10,000', maxFormatted: '20,000', currencyAr: 'ر.س' });

            for (const name of ['quote-ack.ar.hbs', 'quote-staff.ar.hbs']) {
                const tpl = Handlebars.compile(readFileSync(join(__dirname, '../../public/templates', name), 'utf8'));
                const html = tpl({ fullName: 'عمر', email: 'o@x.sa', mobile: '+966551234567', range });
                expect(html).toContain('من <bdi dir="ltr">10,000</bdi> إلى <bdi dir="ltr">20,000</bdi> ر.س');
            }
            for (const name of ['quote-ack.en.hbs', 'quote-staff.en.hbs']) {
                const tpl = Handlebars.compile(readFileSync(join(__dirname, '../../public/templates', name), 'utf8'));
                const html = tpl({ fullName: 'Omar', email: 'o@x.sa', mobile: '+966551234567', range });
                expect(html).toContain('<bdi dir="ltr">SAR 10,000</bdi> – <bdi dir="ltr">SAR 20,000</bdi>');
            }
        });
    });
});
