import { decryptSecret, encryptSecret, isEncryptedSecret, SMTP_PASS_PURPOSE } from '@/common/secret-box';
import { customEnv } from '@/config/custom-env';
import { SectionService } from './section.service';

const ROOT = '9f8e7d6c5b4a39281726354453627180a1b2c3d4';

describe('SectionService legacy SMTP password upgrade', () => {
    const originalSecret = customEnv.JWT_SECRET;
    let prisma: { section: { findUnique: jest.Mock; update: jest.Mock; upsert: jest.Mock } };
    let service: SectionService;

    beforeEach(() => {
        customEnv.JWT_SECRET = ROOT;
        prisma = { section: { findUnique: jest.fn(), update: jest.fn().mockResolvedValue({}), upsert: jest.fn() } };
        service = new SectionService(prisma as never, { record: jest.fn() } as never);
    });

    afterAll(() => {
        customEnv.JWT_SECRET = originalSecret;
    });

    it('encrypts a legacy plaintext password in place and keeps the other settings', async () => {
        prisma.section.findUnique.mockResolvedValue({ data: { smtpHost: 'smtp.example.com', smtpPass: 'legacy-pass' } });

        await expect(service.encryptLegacySmtpPassword()).resolves.toBe(true);

        const arg = prisma.section.update.mock.calls[0][0];
        expect(arg.where).toEqual({ type: 'email-settings' });
        expect(arg.data.data.smtpHost).toBe('smtp.example.com');
        expect(isEncryptedSecret(arg.data.data.smtpPass)).toBe(true);
        expect(JSON.stringify(arg)).not.toContain('legacy-pass');
        expect(decryptSecret(arg.data.data.smtpPass, ROOT, SMTP_PASS_PURPOSE)).toBe('legacy-pass');
    });

    it.each([
        ['already encrypted', { smtpPass: encryptSecret('x', ROOT, SMTP_PASS_PURPOSE) }],
        ['empty', { smtpPass: '' }],
        ['missing', { smtpHost: 'h' }],
    ])('leaves a %s password alone', async (_label, data) => {
        prisma.section.findUnique.mockResolvedValue({ data });
        await expect(service.encryptLegacySmtpPassword()).resolves.toBe(false);
        expect(prisma.section.update).not.toHaveBeenCalled();
    });

    it('does nothing when there is no email-settings section', async () => {
        prisma.section.findUnique.mockResolvedValue(null);
        await expect(service.encryptLegacySmtpPassword()).resolves.toBe(false);
        expect(prisma.section.update).not.toHaveBeenCalled();
    });

    it('does not encrypt (and does not throw) when JWT_SECRET is empty', async () => {
        customEnv.JWT_SECRET = '';
        prisma.section.findUnique.mockResolvedValue({ data: { smtpPass: 'legacy-pass' } });
        await expect(service.encryptLegacySmtpPassword()).resolves.toBe(false);
        expect(prisma.section.update).not.toHaveBeenCalled();
    });

    it('never blocks application startup when the upgrade fails', async () => {
        prisma.section.findUnique.mockRejectedValue(new Error('db down'));
        await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
    });
});

// Feature 005: every section save writes exactly one audit event inside its transaction.
describe('SectionService.updateSection audit', () => {
    const setup = (record = jest.fn().mockResolvedValue(undefined)) => {
        const tx: any = {
            section: {
                findUnique: jest.fn().mockResolvedValue({ data: { title: 'old', smtpPass: 'enc:1' } }),
                upsert: jest.fn().mockResolvedValue({ type: 't' }),
            },
        };
        const prisma: any = { $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(tx)) };
        const audit: any = { record };
        return { tx, prisma, audit, service: new SectionService(prisma, audit) };
    };

    it.each([
        ['estimator-config', 'estimator.update', 'estimator'],
        ['spam-settings', 'settings.update', 'settings'],
        ['email-settings', 'settings.update', 'settings'],
        ['page-home', 'section.update', 'section'],
        ['legal-privacy', 'section.update', 'section'],
    ])('saves %s with one %s event in the same transaction', async (type, action, targetType) => {
        const { tx, audit, service } = setup();
        await service.updateSection(type, { title: 'new', smtpPass: 'enc:2' });
        expect(audit.record).toHaveBeenCalledTimes(1);
        const [event, client] = audit.record.mock.calls[0];
        expect(client).toBe(tx);
        expect(event).toMatchObject({ action, targetType, targetId: type });
        expect(event.changes.title).toEqual({ from: 'old', to: 'new' });
        expect(JSON.stringify(event.changes)).not.toContain('enc:');
    });

    it('uses the caller’s audit action when given', async () => {
        const { audit, service } = setup();
        await service.updateSection('system-settings', { maintenance: { enabled: true } }, { auditAction: 'system.maintenance_on' });
        expect(audit.record.mock.calls[0][0]).toMatchObject({ action: 'system.maintenance_on', targetType: 'system' });
    });

    it('fails the save when the audit event cannot be written (fail-closed)', async () => {
        const { service } = setup(jest.fn().mockRejectedValue(new Error('audit down')));
        await expect(service.updateSection('estimator-config', { a: 1 })).rejects.toThrow('audit down');
    });

    it('runs registered save hooks inside the transaction', async () => {
        const { tx, service } = setup();
        const hook = jest.fn().mockResolvedValue(undefined);
        service.registerSaveHook(hook);
        await service.updateSection('legal-terms', { a: 1 }, { restoredFromId: 'rev-1' });
        expect(hook).toHaveBeenCalledWith(tx, { type: 'legal-terms', data: { a: 1 }, before: expect.anything(), ctx: { restoredFromId: 'rev-1' } });
    });
});
