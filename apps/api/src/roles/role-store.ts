import { Prisma, Role } from '@prisma/client';
import { ALL_PERMISSIONS, PermissionEnum } from '@repo/shared';

type Db = Pick<Prisma.TransactionClient, 'role'>;

export const SUPER_ADMIN_ROLE = { nameAr: 'المدير العام', nameEn: 'Super Admin' };
const NO_ACCESS_NAMES = { ar: 'بدون صلاحيات', en: 'No access' };
const CONVERTED_NAMES = { ar: 'دور محوّل', en: 'Converted role' };

/** The one built-in role; created on first use. */
export async function superAdminRole(db: Db): Promise<Role> {
    const existing = await db.role.findFirst({ where: { isSuperAdmin: true } });
    return existing ?? db.role.create({ data: { ...SUPER_ADMIN_ROLE, isSuperAdmin: true, permissions: [] } });
}

/**
 * The role that grants exactly `permissions`, created when there is none, so people with the same access share a role.
 * The whole catalogue is Super Admin.
 */
export async function roleForPermissions(db: Db, permissions: readonly string[]): Promise<Role> {
    const wanted: PermissionEnum[] = ALL_PERMISSIONS.filter((permission) => permissions.includes(permission));
    if (wanted.length === ALL_PERMISSIONS.length) return superAdminRole(db);

    const roles = await db.role.findMany({ where: { isSuperAdmin: false }, orderBy: { createdAt: 'asc' } });
    const same = roles.find((role) => {
        const stored = Array.isArray(role.permissions) ? (role.permissions as string[]) : [];
        return stored.length === wanted.length && wanted.every((permission) => stored.includes(permission));
    });
    if (same) return same;

    const takenEn = new Set(roles.map((role) => role.nameEn.toLowerCase()));
    const takenAr = new Set(roles.map((role) => role.nameAr));
    const base = wanted.length === 0 ? NO_ACCESS_NAMES : CONVERTED_NAMES;
    const numbered = wanted.length > 0;
    let number = numbered ? 1 : 0;
    const name = (lang: 'ar' | 'en') => (number ? `${base[lang]} ${number}` : base[lang]);
    while (takenEn.has(name('en').toLowerCase()) || takenAr.has(name('ar'))) number += 1;

    return db.role.create({ data: { nameAr: name('ar'), nameEn: name('en'), permissions: wanted } });
}
