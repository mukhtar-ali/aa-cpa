import { z } from 'zod';

/**
 * Sections an editor can preview before saving (feature 005, Story 3): the public page each one is shown on. `key` is
 * the preview token's page key and `path` follows the language prefix. `site-chrome` (header and footer) is shared by
 * every page and lands on the home page.
 */
export const PREVIEWABLE_SECTIONS = {
    'page-home': { key: 'home', path: '' },
    'page-about': { key: 'about', path: '/about' },
    'page-contact': { key: 'contact', path: '/contact' },
    'page-services': { key: 'services', path: '/services' },
    'service-shared': { key: 'services', path: '/services' },
    'page-sectors': { key: 'sectors', path: '/sectors' },
    'page-articles': { key: 'articles', path: '/articles' },
    'page-careers': { key: 'careers', path: '/careers' },
    'legal-privacy': { key: 'privacy', path: '/privacy' },
    'legal-terms': { key: 'terms', path: '/terms' },
    'legal-accessibility': { key: 'accessibility', path: '/accessibility' },
    'site-chrome': { key: 'home', path: '' },
} as const;

export type PreviewableSectionType = keyof typeof PREVIEWABLE_SECTIONS;

export function isPreviewableSection(type: string): type is PreviewableSectionType {
    return Object.prototype.hasOwnProperty.call(PREVIEWABLE_SECTIONS, type);
}

export const PreviewDraftRequestSchema = z.object({
    sectionType: z.string().min(1).max(100),
    data: z.record(z.string(), z.unknown()),
    lang: z.enum(['ar', 'en']).default('ar'),
});
export type PreviewDraftRequest = z.input<typeof PreviewDraftRequestSchema>;

export const PreviewDraftResponseSchema = z.object({ url: z.string(), expiresAt: z.string() });
export type PreviewDraftResponse = z.infer<typeof PreviewDraftResponseSchema>;
