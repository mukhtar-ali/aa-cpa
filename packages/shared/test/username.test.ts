import { describe, expect, it } from 'vitest';
import { createUsername } from '../src';

// ADM-40: an Arabic full name produced the username "__2252".
describe('createUsername', () => {
    it('keeps a latin name readable', () => {
        expect(createUsername('Sara Al-Harbi')).toMatch(/^sara_alharbi_\d{1,4}$/);
    });

    it.each(['سارة الحربي', '  ', '!!!', ''])('never starts with an underscore for %j', (name) => {
        const username = createUsername(name);
        expect(username).toMatch(/^user_\d{1,4}$/);
    });

    it('keeps the latin part of a mixed name, without doubled underscores', () => {
        expect(createUsername('Ali  علي  Hassan')).toMatch(/^ali_hassan_\d{1,4}$/);
    });

    it('stays within 100 characters', () => {
        expect(createUsername('a'.repeat(300)).length).toBeLessThanOrEqual(100);
    });
});
