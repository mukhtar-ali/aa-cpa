import { describe, expect, it } from 'vitest';
import { RedirectFormSchema, RedirectImportRowSchema } from '../src';

// QA round 2, blocker 5: a redirect from / was accepted and made the homepage unreachable.
describe('redirects cannot take over the homepage or system paths', () => {
    it.each(['/', '', 'https://aa-cpa.example/', '/AR', '/en/', '/api/leads', '/_next/static/x.js'])('the form refuses %j', (fromPath) => {
        const parsed = RedirectFormSchema.safeParse({ fromPath: fromPath || '/', toPath: '/services' });
        expect(parsed.success).toBe(false);
    });

    it('the CSV import refuses / too', () => {
        expect(RedirectImportRowSchema.safeParse({ from: '/', to: '/services' }).success).toBe(false);
    });

    it.each(['/about-us.php', '/en/old-page', '/apiary'])('ordinary paths are still allowed: %s', (fromPath) => {
        expect(RedirectFormSchema.safeParse({ fromPath, toPath: '/services' }).success).toBe(true);
    });
});
