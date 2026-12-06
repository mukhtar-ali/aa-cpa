import { z } from 'zod';
import { isHttpUrl } from '../utils/url';
import { PaginationParamsSchema } from './pagination.schema';

export function normalizeFromPath(input: string): string {
    if (!input || typeof input !== 'string') return '';
    let val = input.trim();
    if (val.startsWith('http://') || val.startsWith('https://')) {
        try {
            const parsed = new URL(val);
            val = parsed.pathname;
        } catch {
            // fallback
        }
    }
    const beforeQuery = val.split('?')[0] ?? '';
    val = (beforeQuery.split('#')[0] ?? '').trim();
    if (!val.startsWith('/')) {
        val = '/' + val;
    }
    if (val.length > 1 && val.endsWith('/')) {
        val = val.replace(/\/+$/, '');
    }
    return val.toLowerCase();
}

export function normalizeToPath(input: string): string {
    if (!input || typeof input !== 'string') return '';
    let val = input.trim();
    if (val.startsWith('http://') || val.startsWith('https://')) {
        return val;
    }
    if (!val.startsWith('/')) {
        val = '/' + val;
    }
    if (val.length > 1 && val.endsWith('/')) {
        val = val.replace(/\/+$/, '');
    }
    return val;
}

/**
 * Source paths a redirect may never take over (QA round 2, blocker 5: a redirect from / made the homepage unreachable).
 * The site strips the language prefix before matching, so `/` would also capture /ar and /en. Framework and API paths
 * are listed too: redirecting them would break the site itself, not just a page.
 */
const PROTECTED_REDIRECT_EXACT = new Set(['/', '/ar', '/en']);
const PROTECTED_REDIRECT_PREFIXES = ['/_next', '/api'];

/** True when `fromPath` (already normalised) must not be redirected. */
export function isProtectedRedirectSource(fromPath: string): boolean {
    const path = fromPath.toLowerCase();
    if (PROTECTED_REDIRECT_EXACT.has(path)) return true;
    return PROTECTED_REDIRECT_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export const PROTECTED_REDIRECT_MESSAGE = 'The homepage (/, /ar, /en) and system paths (/_next, /api) cannot be redirected';

export const RedirectTypeSchema = z.enum(['permanent', 'temporary']);
export type RedirectType = z.infer<typeof RedirectTypeSchema>;

export const RedirectSourceSchema = z.enum(['manual', 'legacy_import', 'slug_change']);
export type RedirectSource = z.infer<typeof RedirectSourceSchema>;

export const RedirectFormSchema = z
    .object({
        fromPath: z
            .string()
            .min(1, 'Source path is required')
            .max(500, 'Source path must not exceed 500 characters')
            .transform(normalizeFromPath),
        toPath: z
            .string()
            .min(1, 'Target is required')
            .max(500, 'Target must not exceed 500 characters')
            // "javascript:x" would otherwise be saved as the path "/javascript:x".
            .refine(
                (value) => !/^[a-z][a-z0-9+.-]*:/i.test(value.replace(/[\u0000-\u001F\u007F\s]+/g, '')) || isHttpUrl(value),
                'Use a site path such as /about or a full http(s) link',
            )
            .transform(normalizeToPath),
        type: RedirectTypeSchema.default('permanent'),
        source: RedirectSourceSchema.optional().default('manual'),
    })
    // Two empty fields are "required" errors, not also "equal" ones.
    .refine((data) => !data.fromPath || data.fromPath !== data.toPath, {
        message: 'Target must be different from the source path',
        path: ['toPath'],
    })
    .refine((data) => !isProtectedRedirectSource(data.fromPath), {
        message: PROTECTED_REDIRECT_MESSAGE,
        path: ['fromPath'],
    });

export const RedirectAdminSchema = z.object({
    id: z.string(),
    fromPath: z.string(),
    toPath: z.string(),
    type: RedirectTypeSchema,
    source: RedirectSourceSchema,
    hits: z.number().int().default(0),
    lastHitAt: z.union([z.string(), z.date()]).nullable().optional(),
    createdById: z.string().nullable().optional(),
    createdBy: z
        .object({
            id: z.string(),
            fullName: z.string(),
            email: z.string(),
        })
        .nullable()
        .optional(),
    createdAt: z.union([z.string(), z.date()]),
    updatedAt: z.union([z.string(), z.date()]),
});

export const RedirectImportRowSchema = z
    .object({
        from: z
            .string()
            .min(1, 'from is required')
            .max(500, 'from must not exceed 500 characters')
            .transform(normalizeFromPath),
        to: z
            .string()
            .min(1, 'to is required')
            .max(500, 'to must not exceed 500 characters')
            .transform(normalizeToPath),
        type: z
            .preprocess((val) => {
                if (typeof val === 'string') {
                    const lower = val.trim().toLowerCase();
                    if (lower === '308' || lower === '301' || lower === 'permanent') return 'permanent';
                    if (lower === '307' || lower === '302' || lower === 'temporary') return 'temporary';
                }
                return val;
            }, RedirectTypeSchema)
            .default('permanent'),
    })
    .refine((data) => data.from !== data.to, {
        message: 'to must not equal from',
        path: ['to'],
    })
    .refine((data) => !isProtectedRedirectSource(data.from), {
        message: PROTECTED_REDIRECT_MESSAGE,
        path: ['from'],
    });

export const RedirectMapWebSchema = z.record(
    z.string(),
    z.object({
        to: z.string(),
        type: RedirectTypeSchema,
    }),
);

export const RedirectFilterSchema = PaginationParamsSchema.extend({
    source: RedirectSourceSchema.optional(),
    type: RedirectTypeSchema.optional(),
});

export const RedirectListAdminSchema = z.object({
    items: z.array(RedirectAdminSchema),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
});
