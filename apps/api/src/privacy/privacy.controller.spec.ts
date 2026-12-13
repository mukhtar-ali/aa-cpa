import { ForbiddenException } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';
import { PrivacyController } from './privacy.controller';

describe('PrivacyController export', () => {
    const exportForEmail = jest.fn().mockResolvedValue({});
    const controller = new PrivacyController({ exportForEmail } as never);
    const as = (...permissions: PermissionEnum[]) => ({ user: { permissions } });

    beforeEach(() => exportForEmail.mockClear());

    it('gives a leads-erase role only the leads part', async () => {
        await controller.exportData({ email: 'a@b.sa' }, as(PermissionEnum.AdminPortalLeadsErase));
        expect(exportForEmail).toHaveBeenCalledWith('a@b.sa', { leads: true, applications: false });
    });

    it('gives an applications-erase role only the applications part', async () => {
        await controller.exportData({ email: 'a@b.sa' }, as(PermissionEnum.AdminPortalApplicationsErase));
        expect(exportForEmail).toHaveBeenCalledWith('a@b.sa', { leads: false, applications: true });
    });

    it('gives a role with both the whole export', async () => {
        await controller.exportData({ email: 'a@b.sa' }, as(PermissionEnum.AdminPortalLeadsErase, PermissionEnum.AdminPortalApplicationsErase));
        expect(exportForEmail).toHaveBeenCalledWith('a@b.sa', { leads: true, applications: true });
    });

    it('refuses a role with neither', async () => {
        await expect(controller.exportData({ email: 'a@b.sa' }, as(PermissionEnum.AdminPortalLeadsView))).rejects.toThrow(ForbiddenException);
        expect(exportForEmail).not.toHaveBeenCalled();
    });
});
