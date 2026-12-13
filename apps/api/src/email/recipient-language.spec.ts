import { recipientLanguage } from './recipient-language';

describe('recipientLanguage', () => {
    const users: Record<string, string> = { 'en@firm.test': 'en', 'ar@firm.test': 'ar' };
    const db = { user: { findFirst: jest.fn(async ({ where }) => (users[where.email] ? { adminLanguage: users[where.email] } : null)) } };

    it.each([
        ['en@firm.test', 'en'],
        ['ar@firm.test', 'ar'],
        [' en@firm.test ', 'en'],
        ['info@firm.test', 'ar'],
    ])('writes to %s in %s', async (email, language) => {
        expect(await recipientLanguage(db, email)).toBe(language);
    });

    it('ignores deleted accounts', async () => {
        await recipientLanguage(db, 'en@firm.test');
        expect(db.user.findFirst).toHaveBeenLastCalledWith(expect.objectContaining({ where: { email: 'en@firm.test', isDeleted: false } }));
    });
});
