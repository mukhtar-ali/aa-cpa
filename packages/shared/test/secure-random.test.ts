import { describe, expect, it, vi } from 'vitest';
import { createRandomOtp, createRandomPassword, secureRandomInt } from '../src/utils/string';

describe('secure random credentials', () => {
    it('never calls Math.random for a password or a one-time code', () => {
        const spy = vi.spyOn(Math, 'random');
        createRandomPassword(16);
        createRandomOtp(6);
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
    });

    it('gives a one-time code of the asked length made of digits only', () => {
        for (let i = 0; i < 200; i++) expect(createRandomOtp(6)).toMatch(/^\d{6}$/);
    });

    it('keeps the password rules: a lowercase, an uppercase, a digit and a special character', () => {
        for (let i = 0; i < 200; i++) {
            const password = createRandomPassword(10);
            expect(password).toHaveLength(10);
            expect(password).toMatch(/[a-z]/);
            expect(password).toMatch(/[A-Z]/);
            expect(password).toMatch(/\d/);
            expect(password).toMatch(/[@$!%*?&]/);
        }
    });

    it('stays inside the range and reaches every value', () => {
        const seen = new Set<number>();
        for (let i = 0; i < 2000; i++) {
            const n = secureRandomInt(7);
            expect(n).toBeGreaterThanOrEqual(0);
            expect(n).toBeLessThan(7);
            seen.add(n);
        }
        expect(seen.size).toBe(7);
    });

    it('refuses a range it cannot serve fairly', () => {
        expect(() => secureRandomInt(0)).toThrow(RangeError);
        expect(() => secureRandomInt(1.5)).toThrow(RangeError);
        expect(secureRandomInt(1)).toBe(0);
    });
});
