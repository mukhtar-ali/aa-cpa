import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PermissionEnum, SectionType } from '@repo/shared';
import { AdminSectionController } from './admin-section.controller';
import { SectionService } from './section.service';

describe('AdminSectionController', () => {
    let controller: AdminSectionController;
    let sectionService: jest.Mocked<SectionService>;

    beforeEach(() => {
        sectionService = {
            getSection: jest.fn(),
            updateSection: jest.fn(),
        } as unknown as jest.Mocked<SectionService>;

        controller = new AdminSectionController(sectionService);
    });

    describe('getSection', () => {
        it('delegates to sectionService.getSection', async () => {
            sectionService.getSection.mockResolvedValue({ some: 'data' });
            const res = await controller.getSection(SectionType.SpamSettings, { user: { permissions: [PermissionEnum.AdminPortalNotificationSettingsUpdate] } });
            expect(res).toEqual({ some: 'data' });
            expect(sectionService.getSection).toHaveBeenCalledWith(SectionType.SpamSettings);
        });

        it.each(['email-settings', 'website-info', 'no-such-section'])('does not hand out %s, which it does not edit', async (type) => {
            await expect(controller.getSection(type, {})).rejects.toThrow(NotFoundException);
            expect(sectionService.getSection).not.toHaveBeenCalled();
        });

        it('keeps the notification and bot check settings from someone who may only view content', async () => {
            const viewer = { user: { permissions: [PermissionEnum.AdminPortalPagesView] } };
            for (const type of [SectionType.NotificationSettings, SectionType.SpamSettings]) {
                await expect(controller.getSection(type, viewer)).rejects.toThrow(ForbiddenException);
            }
            sectionService.getSection.mockResolvedValue({});
            await expect(controller.getSection(SectionType.SiteChrome, viewer)).resolves.toBeDefined();
            await expect(controller.getSection(SectionType.SpamSettings, { user: { permissions: [PermissionEnum.AdminPortalNotificationSettingsView] } })).resolves.toBeDefined();
        });
    });

    describe('updateSection', () => {
        it('throws ForbiddenException if user lacks permission for the type', async () => {
            const req = { user: { permissions: [PermissionEnum.AdminPortalPagesView] } };
            await expect(
                controller.updateSection(SectionType.SpamSettings, {}, req),
            ).rejects.toThrow(ForbiddenException);
        });

        it('throws BadRequestException if body fails Zod schema validation', async () => {
            const req = {
                user: { permissions: [PermissionEnum.AdminPortalNotificationSettingsUpdate] },
            };
            const invalidBody = { turnstileEnabled: 'invalid' };
            await expect(
                controller.updateSection(SectionType.SpamSettings, invalidBody, req),
            ).rejects.toThrow(BadRequestException);
        });

        it('validates and updates section when payload and permissions are valid', async () => {
            const req = {
                user: { permissions: [PermissionEnum.AdminPortalNotificationSettingsUpdate] },
            };
            const validBody = {
                turnstileEnabled: true,
                turnstileSiteKey: '0x4AAAA',
                minFillSeconds: 5,
            };
            sectionService.updateSection.mockResolvedValue({ id: '1' } as any);

            const res = await controller.updateSection(SectionType.SpamSettings, validBody, req);
            expect(res).toEqual({ id: '1' });
            expect(sectionService.updateSection).toHaveBeenCalledWith(
                SectionType.SpamSettings,
                validBody,
            );
        });
    });
});
