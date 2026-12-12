import type { AuditTargetType } from '@repo/shared';

/**
 * Which fields of a changed record may be written into an audit event's `changes` (research R3, FR-007). Leads,
 * applicants and data subjects are personal data, so their records use a short allow-list; content and page sections
 * are public text, so everything except technical columns is kept; settings drop anything that looks like a secret.
 */
type Rule = { kind: 'allow'; keys: readonly string[] } | { kind: 'allExcept'; keys: readonly string[]; patterns?: readonly RegExp[] } | { kind: 'none' };

const TECHNICAL = ['id', 'createdAt', 'updatedAt', 'deletedAt', 'isDeleted'] as const;
const SECRET_PATTERNS = [/pass/i, /secret/i, /token/i, /key$/i, /apikey/i] as const;

const GROUPS = {
    // Secret-looking keys are dropped from every group that keeps all fields, not only settings (defence in depth).
    content: { kind: 'allExcept', keys: TECHNICAL, patterns: SECRET_PATTERNS },
    section: { kind: 'allExcept', keys: TECHNICAL, patterns: SECRET_PATTERNS },
    estimator: { kind: 'allExcept', keys: TECHNICAL, patterns: SECRET_PATTERNS },
    settings: { kind: 'allExcept', keys: [...TECHNICAL, 'smtpPass', 'smtpUser'], patterns: SECRET_PATTERNS },
    lead: { kind: 'allow', keys: ['status', 'assignedToId'] },
    application: { kind: 'allow', keys: ['status', 'assignedToId'] },
    user: { kind: 'allow', keys: ['isActive', 'permissions', 'fullName', 'username', 'role'] },
    role: { kind: 'allow', keys: ['nameAr', 'nameEn', 'description', 'permissions'] },
    redirect: { kind: 'allow', keys: ['fromPath', 'toPath', 'type', 'isActive', 'source'] },
    media: { kind: 'allow', keys: ['altAr', 'altEn', 'fileName'] },
    none: { kind: 'none' },
} satisfies Record<string, Rule>;

export type RedactionGroup = keyof typeof GROUPS;

/** Every target type maps to exactly one group (data-model.md "redaction group"). */
export const REDACTION_GROUP: Record<AuditTargetType, RedactionGroup> = {
    service: 'content',
    sector: 'content',
    article: 'content',
    author: 'content',
    article_category: 'content',
    job: 'content',
    job_department: 'content',
    office: 'content',
    testimonial: 'content',
    client_logo: 'content',
    credential: 'content',
    faq: 'content',
    section: 'section',
    estimator: 'estimator',
    settings: 'settings',
    system: 'settings',
    lead: 'lead',
    application: 'application',
    user: 'user',
    role: 'role',
    redirect: 'redirect',
    media: 'media',
    revision: 'none',
    audit: 'none',
    privacy: 'none',
};

export type AuditChanges = Record<string, { from: unknown; to: unknown }>;

function allowed(rule: Rule, key: string): boolean {
    if (rule.kind === 'none') return false;
    if (rule.kind === 'allow') return rule.keys.includes(key);
    if (rule.keys.includes(key)) return false;
    return !(rule.patterns ?? []).some((pattern) => pattern.test(key));
}

function stable(value: unknown): string {
    if (value === undefined) return 'undefined';
    if (value instanceof Date) return JSON.stringify(value.toISOString());
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (value && typeof value === 'object') {
        const entries = Object.keys(value as object)
            .sort()
            .map((k) => `${JSON.stringify(k)}:${stable((value as Record<string, unknown>)[k])}`);
        return `{${entries.join(',')}}`;
    }
    return JSON.stringify(value);
}

function plain(value: unknown): unknown {
    if (value instanceof Date) return value.toISOString();
    if (value === undefined) return null;
    return value;
}

/** Removes secret-looking keys from nested settings values too (an SMTP block inside a settings object). */
function scrub(rule: Rule, value: unknown): unknown {
    if (rule.kind !== 'allExcept' || !rule.patterns || !value || typeof value !== 'object' || Array.isArray(value)) {
        return plain(value);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (rule.patterns.some((pattern) => pattern.test(k))) continue;
        out[k] = scrub(rule, v);
    }
    return out;
}

/**
 * The allowed fields that differ between `before` and `after` (either may be null for create/delete), or null when
 * nothing allowed changed.
 */
export function diffAllowed(targetType: AuditTargetType, before: unknown, after: unknown): AuditChanges | null {
    const group = REDACTION_GROUP[targetType];
    if (!group) throw new Error(`No redaction group for audit target type "${targetType}"`);
    const rule: Rule = GROUPS[group];
    const a = (before && typeof before === 'object' ? before : {}) as Record<string, unknown>;
    const b = (after && typeof after === 'object' ? after : {}) as Record<string, unknown>;
    const changes: AuditChanges = {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (!allowed(rule, key)) continue;
        if (stable(a[key]) === stable(b[key])) continue;
        changes[key] = { from: scrub(rule, a[key]), to: scrub(rule, b[key]) };
    }
    return Object.keys(changes).length > 0 ? changes : null;
}
