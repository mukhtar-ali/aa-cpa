import { ConflictException } from '@nestjs/common';

/** Minimal Prisma delegate shape for a model with a unique text column and soft delete. */
interface SoftDeleteDelegate {
    findUnique(args: { where: Record<string, string> }): Promise<{ id: string; isDeleted: boolean } | null>;
    update(args: { where: { id: string }; data: Record<string, string> }): Promise<unknown>;
}

/**
 * ADM-18: deleted items are soft-deleted, so they kept their slug (or a user their email and username) and the unique
 * index made re-creating the same name fail with a 500 or "already in use" forever. When a DELETED row holds `value`,
 * its column is renamed to `<value>--deleted-<id>` (cut to `maxLength`) so the name is free again; the deleted row
 * itself is kept. Returns true when a live row holds the name (the caller reports the conflict).
 */
export async function releaseNameFromDeleted(
    delegate: SoftDeleteDelegate,
    field: string,
    value: string,
    maxLength: number,
): Promise<boolean> {
    const holder = await delegate.findUnique({ where: { [field]: value } });
    if (!holder) return false;
    if (!holder.isDeleted) return true;
    const suffix = `--deleted-${holder.id.replace(/-/g, '').slice(0, 8)}`;
    await delegate.update({ where: { id: holder.id }, data: { [field]: `${value.slice(0, maxLength - suffix.length)}${suffix}` } });
    return false;
}

/** 409 that names the field, in the API's validation error shape, so the admin can mark the field (ADM-19). */
export function duplicateNameConflict(field: string, message: string): ConflictException {
    return new ConflictException({ statusCode: 409, message, errors: [{ field, message, code: 'duplicate' }] });
}

/**
 * A free slug based on `base` for content whose slug was generated from its title: base, base-2, base-3 …
 * (a hyphen, never "_1": job slugs only allow letters, digits and hyphens). Names held by deleted rows are freed first.
 */
export async function firstFreeSlug(delegate: SoftDeleteDelegate, base: string, maxLength: number): Promise<string> {
    for (let n = 1; n < 1000; n++) {
        const suffix = n === 1 ? '' : `-${n}`;
        const candidate = `${base.slice(0, maxLength - suffix.length)}${suffix}`;
        if (!(await releaseNameFromDeleted(delegate, 'slug', candidate, maxLength))) return candidate;
    }
    throw duplicateNameConflict('slug', `No free address based on "${base}"`);
}
