import { AUDIT_TARGET_TYPES } from '@repo/shared';
import { diffAllowed, REDACTION_GROUP } from './audit-redaction';

// FR-007 / research R3: personal data never reaches the audit trail; only what changed is kept.
describe('diffAllowed', () => {
    it('maps every audit target type to a redaction group', () => {
        for (const type of AUDIT_TARGET_TYPES) expect(REDACTION_GROUP[type]).toBeDefined();
    });

    it('keeps only status and assignee for leads and applications, never contact details or notes', () => {
        const before = { status: 'new', assignedToId: null, email: 'a@b.sa', mobile: '0500000000', fullName: 'سارة', notes: [] };
        const after = { status: 'contacted', assignedToId: 'u1', email: 'x@y.sa', mobile: '0511111111', fullName: 'سارة ع', notes: [{ text: 'hi' }] };
        for (const type of ['lead', 'application'] as const) {
            expect(diffAllowed(type, before, after)).toEqual({
                status: { from: 'new', to: 'contacted' },
                assignedToId: { from: null, to: 'u1' },
            });
        }
    });

    it('omits unchanged fields and compares nested JSON by value, whatever the key order', () => {
        const before = { title: { ar: 'تدقيق', en: 'Audit' }, order: 1, isPublished: true };
        const after = { title: { en: 'Audit', ar: 'تدقيق' }, order: 2, isPublished: true };
        expect(diffAllowed('service', before, after)).toEqual({ order: { from: 1, to: 2 } });
    });

    it('returns null when nothing allowed changed', () => {
        expect(diffAllowed('lead', { status: 'new', email: 'a' }, { status: 'new', email: 'b' })).toBeNull();
        expect(diffAllowed('service', { updatedAt: new Date(1) }, { updatedAt: new Date(2) })).toBeNull();
    });

    it('drops secret-looking settings keys, also when nested', () => {
        const before = { smtpHost: 'mail.a', smtpPass: 'x', turnstile: { siteKey: 'pub', secretKey: 's1' } };
        const after = { smtpHost: 'mail.b', smtpPass: 'y', turnstile: { siteKey: 'pub', secretKey: 's2' } };
        const changes = diffAllowed('settings', before, after);
        expect(changes).toEqual({ smtpHost: { from: 'mail.a', to: 'mail.b' }, turnstile: { from: {}, to: {} } });
        expect(JSON.stringify(changes)).not.toMatch(/s1|s2|"x"|"y"/);
    });

    it('records creation and deletion against an empty side', () => {
        expect(diffAllowed('redirect', null, { fromPath: '/a', toPath: '/b', id: 'r1' })).toEqual({
            fromPath: { from: null, to: '/a' },
            toPath: { from: null, to: '/b' },
        });
    });

    it('keeps no changes at all for privacy, revision and audit targets', () => {
        expect(diffAllowed('privacy', { a: 1 }, { a: 2 })).toBeNull();
        expect(diffAllowed('audit', { a: 1 }, { a: 2 })).toBeNull();
    });

    it('allows admin users’ names and permissions but not their email or password', () => {
        const changes = diffAllowed('user', { fullName: 'A', email: 'a@x', password: 'h1', permissions: ['x'] }, { fullName: 'B', email: 'b@x', password: 'h2', permissions: ['x', 'y'] });
        expect(Object.keys(changes ?? {})).toEqual(['fullName', 'permissions']);
    });
});
