import { databaseTarget, resetTestDatabase, resolveTestDatabaseUrl } from './test-database';

const DEV = 'mysql://root:secret@localhost:3306/aa-cpa';
const TEST = 'mysql://root:secret@localhost:3306/aa-cpa_test';

describe('resolveTestDatabaseUrl', () => {
    it.each([{}, { DATABASE_URL_TEST: '' }, { DATABASE_URL_TEST: '   ' }])(
        'refuses when DATABASE_URL_TEST is missing (%j), and never falls back to DATABASE_URL',
        (shell) => {
            expect(() => resolveTestDatabaseUrl({ ...shell, DATABASE_URL: DEV }, { DATABASE_URL: DEV })).toThrow(
                /DATABASE_URL_TEST is not set/,
            );
        },
    );

    it.each([
        ['the identical string', DEV],
        ['another loopback name', 'mysql://root:secret@127.0.0.1:3306/aa-cpa'],
        ['IPv6 loopback', 'mysql://root:secret@[::1]:3306/aa-cpa'],
        ['the default port left out', 'mysql://root:secret@localhost/aa-cpa'],
        ['other credentials', 'mysql://tester:other@localhost:3306/aa-cpa'],
        ['query options', `${DEV}?connection_limit=1`],
        ['another letter case', 'mysql://root:secret@LOCALHOST:3306/AA-CPA'],
        ['an encoded name', 'mysql://root:secret@localhost:3306/aa%2Dcpa'],
    ])('refuses the same database as DATABASE_URL written as %s', (_label, url) => {
        expect(() => resolveTestDatabaseUrl({ DATABASE_URL_TEST: url }, { DATABASE_URL: DEV })).toThrow(/same database/);
    });

    it('compares with the .env file even when the shell overrides DATABASE_URL, and the other way round', () => {
        const elsewhere = 'mysql://root:secret@localhost:3306/elsewhere';
        expect(() => resolveTestDatabaseUrl({ DATABASE_URL: elsewhere, DATABASE_URL_TEST: DEV }, { DATABASE_URL: DEV })).toThrow(/same database/);
        expect(() => resolveTestDatabaseUrl({ DATABASE_URL: DEV, DATABASE_URL_TEST: DEV }, { DATABASE_URL: elsewhere })).toThrow(/same database/);
    });

    it.each([
        ['another database name', TEST],
        ['another port', 'mysql://root:secret@localhost:3307/aa-cpa'],
        ['another host', 'mysql://root:secret@db.test.internal:3306/aa-cpa'],
    ])('accepts %s', (_label, url) => {
        expect(resolveTestDatabaseUrl({ DATABASE_URL_TEST: url }, { DATABASE_URL: DEV })).toBe(url);
    });

    it('reads DATABASE_URL_TEST from the .env file, and the shell wins over it', () => {
        expect(resolveTestDatabaseUrl({}, { DATABASE_URL: DEV, DATABASE_URL_TEST: TEST })).toBe(TEST);
        const other = 'mysql://root:secret@localhost:3306/other_test';
        expect(resolveTestDatabaseUrl({ DATABASE_URL_TEST: other }, { DATABASE_URL_TEST: TEST })).toBe(other);
    });

    it('works without any DATABASE_URL (a clean checkout)', () => {
        expect(resolveTestDatabaseUrl({ DATABASE_URL_TEST: TEST }, {})).toBe(TEST);
    });

    it.each(['not a url', 'postgres://localhost/aa-cpa_test', 'mysql://localhost:3306'])(
        'refuses an unusable test URL (%s)',
        (url) => {
            expect(() => resolveTestDatabaseUrl({ DATABASE_URL_TEST: url }, {})).toThrow(/DATABASE_URL_TEST/);
        },
    );

    it('refuses when DATABASE_URL cannot be read, since it cannot be shown to differ', () => {
        expect(() => resolveTestDatabaseUrl({ DATABASE_URL_TEST: TEST }, { DATABASE_URL: 'garbage' })).toThrow(/DATABASE_URL is not/);
    });

    it('never puts a password in the error', () => {
        for (const url of [DEV, 'mysql://root:secret@[bad']) {
            expect(() => resolveTestDatabaseUrl({ DATABASE_URL_TEST: url }, { DATABASE_URL: DEV })).toThrow(
                expect.objectContaining({ message: expect.not.stringContaining('secret') }),
            );
        }
    });

    it('treats the default port and 127.x as localhost:3306', () => {
        expect(databaseTarget('mysql://u@127.0.1.1/Shop', 'X')).toEqual({ host: 'localhost', port: '3306', database: 'shop' });
    });
});

describe('resetTestDatabase', () => {
    it('resets the test database, not DATABASE_URL', () => {
        const run = jest.fn();
        resetTestDatabase({ DATABASE_URL: DEV, DATABASE_URL_TEST: TEST }, {}, run);
        expect(run).toHaveBeenCalledTimes(1);
        expect(run.mock.calls[0][0]).toContain('migrate reset');
        expect(run.mock.calls[0][1].env.DATABASE_URL).toBe(TEST);
    });

    it.each([{ DATABASE_URL: DEV }, { DATABASE_URL: DEV, DATABASE_URL_TEST: DEV }])(
        'runs no command at all when refused (%#)',
        (shell) => {
            const run = jest.fn();
            expect(() => resetTestDatabase(shell, {}, run)).toThrow();
            expect(run).not.toHaveBeenCalled();
        },
    );

    it('lets a failed reset stop the run', () => {
        const run = jest.fn(() => {
            throw new Error('reset failed');
        });
        expect(() => resetTestDatabase({ DATABASE_URL_TEST: TEST }, {}, run)).toThrow('reset failed');
    });
});
