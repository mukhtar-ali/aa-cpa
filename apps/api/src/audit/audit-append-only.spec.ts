import * as fs from 'fs';
import * as path from 'path';

// FR-003: audit events are append-only. Only the retention job may delete them, and nothing may update them.
describe('audit trail is append-only', () => {
    const root = path.join(__dirname, '..');
    const allowed = new Set([path.join(__dirname, 'audit-prune.cron.ts')]);
    const forbidden = /\bauditEvent\s*\.\s*(update|updateMany|delete|deleteMany|upsert)\s*\(/;

    const files: string[] = [];
    const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) files.push(full);
        }
    };
    walk(root);

    it('has no code outside the prune job that changes or deletes audit events', () => {
        const offenders = files.filter((file) => !allowed.has(file) && forbidden.test(fs.readFileSync(file, 'utf8')));
        expect(offenders).toEqual([]);
    });

    it('still finds the prune job (the guard is not vacuous)', () => {
        expect(files).toContain(path.join(__dirname, 'audit-prune.cron.ts'));
        expect(forbidden.test(fs.readFileSync(path.join(__dirname, 'audit-prune.cron.ts'), 'utf8'))).toBe(true);
    });
});
