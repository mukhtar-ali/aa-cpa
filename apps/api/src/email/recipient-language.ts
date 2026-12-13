/** Which language to write to an address in (feature 005, FR-042). */
export type EmailLanguage = 'ar' | 'en';

export const adminEmailLanguage = (saved: unknown): EmailLanguage => (saved === 'en' ? 'en' : 'ar');

/** The language of the admin who owns this address; Arabic for an address that belongs to no one. `db` is Prisma or a transaction. */
export async function recipientLanguage(db: any, email: string): Promise<EmailLanguage> {
    const user = await db.user?.findFirst({ where: { email: email.trim(), isDeleted: false }, select: { adminLanguage: true } });
    return adminEmailLanguage(user?.adminLanguage);
}
