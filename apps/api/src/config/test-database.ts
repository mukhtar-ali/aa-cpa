import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';

/**
 * Which database the API e2e tests may use. They ERASE it (`prisma migrate reset`, and specs delete rows), so it is
 * `DATABASE_URL_TEST` only, never a fallback to `DATABASE_URL`, and never the same database under another spelling.
 */

type Env = Record<string, string | undefined>;

export interface DatabaseTarget {
    host: string;
    port: string;
    database: string;
}

const API_ROOT = join(__dirname, '..', '..');

/** Every name for this machine counts as the same host. */
const isLoopback = (host: string) =>
    host === 'localhost' || host === '::1' || host === '0.0.0.0' || host === '::' || /^127(\.\d{1,3}){3}$/.test(host);

/** Host, port and database name of a MySQL URL, normalised so two spellings of one database compare equal. */
export function databaseTarget(url: string, variable: string): DatabaseTarget {
    let parsed: URL;
    try {
        parsed = new URL(url.trim());
    } catch {
        // The URL holds a password: name the variable, never echo the value.
        throw new Error(`${variable} is not a valid database URL`);
    }
    if (parsed.protocol !== 'mysql:') throw new Error(`${variable} must be a mysql:// URL`);
    const host = decodeURIComponent(parsed.hostname).toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    // MySQL database names are case-insensitive on Windows and macOS.
    const database = decodeURIComponent(parsed.pathname.replace(/^\//, '')).toLowerCase();
    if (!host || !database) throw new Error(`${variable} must name a host and a database`);
    return { host: isLoopback(host) ? 'localhost' : host, port: parsed.port || '3306', database };
}

/**
 * The URL the e2e tests may use, or an error. `shell` is the process environment, `file` the parsed apps/api/.env.
 * It is compared with both DATABASE_URL values: overriding one in the shell must not open the other to the tests.
 */
export function resolveTestDatabaseUrl(shell: Env, file: Env): string {
    const testUrl = (shell.DATABASE_URL_TEST || file.DATABASE_URL_TEST || '').trim();
    if (!testUrl) {
        throw new Error(
            'DATABASE_URL_TEST is not set. The API e2e tests ERASE their database, so they need one of its own: set it in ' +
                'apps/api/.env or the environment (see apps/api/.env.example). DATABASE_URL is never used instead.',
        );
    }
    const test = databaseTarget(testUrl, 'DATABASE_URL_TEST');
    for (const url of [shell.DATABASE_URL, file.DATABASE_URL]) {
        if (!url?.trim()) continue;
        const main = databaseTarget(url, 'DATABASE_URL');
        if (main.host === test.host && main.port === test.port && main.database === test.database) {
            throw new Error(
                `DATABASE_URL_TEST points to the same database as DATABASE_URL (${test.database} on ${test.host}:${test.port}). ` +
                    'The API e2e tests erase their database: give them a different one.',
            );
        }
    }
    return testUrl;
}

/** apps/api/.env, read without touching process.env. */
export function readEnvFile(path = join(API_ROOT, '.env')): Env {
    return existsSync(path) ? parse(readFileSync(path)) : {};
}

type Run = (command: string, options: { cwd: string; env: NodeJS.ProcessEnv; stdio: 'inherit' }) => unknown;

/**
 * Empties and re-migrates the test database before a run. A refusal or a failed reset throws, which stops the run:
 * tests must never go on against a database in an unknown state. Client generation is skipped (a running dev API locks
 * the generated engine on Windows).
 */
export function resetTestDatabase(shell: NodeJS.ProcessEnv, file: Env, run: Run = execSync): void {
    const url = resolveTestDatabaseUrl(shell, file);
    run('npx prisma migrate reset --force --skip-seed --skip-generate', {
        cwd: API_ROOT,
        env: { ...shell, DATABASE_URL: url },
        stdio: 'inherit',
    });
}
