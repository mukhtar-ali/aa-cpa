import { BadRequestException } from '@nestjs/common';
import { PermissionEnum } from '@repo/shared';
import { assertAssignable } from './assignee';

describe('assertAssignable (ADM-09, ADM-10)', () => {
    const users = (user: unknown) => ({ findUnique: jest.fn().mockResolvedValue(user) });
    const view = PermissionEnum.AdminPortalLeadsView;

    it('accepts an active user who can see the item, and unassigning', async () => {
        await expect(assertAssignable(users({ id: 'u', isActive: true, isDeleted: false, role: { isSuperAdmin: false, permissions: [view] } }), 'u', view)).resolves.toBeUndefined();
        await expect(assertAssignable(users(null), null, view)).resolves.toBeUndefined();
    });

    it.each([
        ['unknown', null],
        ['inactive', { id: 'u', isActive: false, isDeleted: false, role: { isSuperAdmin: false, permissions: [view] } }],
        ['deleted', { id: 'u', isActive: true, isDeleted: true, role: { isSuperAdmin: false, permissions: [view] } }],
        ['without access', { id: 'u', isActive: true, isDeleted: false, role: null }],
    ])('refuses a user who is %s', async (_label, user) => {
        await expect(assertAssignable(users(user), 'u', view)).rejects.toThrow(BadRequestException);
    });
});
