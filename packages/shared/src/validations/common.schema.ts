import { z } from 'zod';
import { emailValidation, urlValidation } from './base.schema';
import { MediaType } from '../enums';

export const MultiLanguageFieldSchema = z.object({
    en: z.string(),
    ar: z.string(),
});

const hasText = (value: string | undefined) => Boolean(value?.trim());

/** A bilingual value that may be left completely empty, but not filled in English only (Arabic is required, FR-012). */
export const ArabicRequiredSchema = MultiLanguageFieldSchema.refine((value) => hasText(value.ar) || !hasText(value.en), {
    message: 'The Arabic text is required',
    path: ['ar'],
});

/** A list of editable rows: rows with nothing in them are dropped instead of being saved as blank bullets. */
export const optionalRows = <T extends z.ZodTypeAny>(row: T, text: (value: z.output<T>) => string | undefined) =>
    z
        .array(row)
        .default([])
        .transform((rows) => rows.filter((value) => hasText(text(value))));

/**
 * A multi-language field whose Arabic text is mandatory (Arabic is the primary language), e.g. the title of a
 * service, sector, article, job or section. English is optional and defaults to empty string.
 */
export const RequiredTitleSchema = MultiLanguageFieldSchema.extend({
    ar: z.string().trim().min(1, 'Arabic title is required'),
    en: z.string().default(''),
});

/**
 * A title column: 255 characters. A longer title used to reach the database and come back as a 500 (ADM-23). Not for
 * summaries, which are long text.
 */
export const ContentTitleSchema = RequiredTitleSchema.extend({
    ar: z.string().trim().min(1, 'Arabic title is required').max(255, 'The title must not exceed 255 characters'),
    en: z.string().max(255, 'The title must not exceed 255 characters').default(''),
});

/** The SEO title shown in search results; longer than this is cut off there anyway. */
export const MetaTitleSchema = MultiLanguageFieldSchema.extend({
    ar: z.string().max(120, 'The SEO title must not exceed 120 characters'),
    en: z.string().max(120, 'The SEO title must not exceed 120 characters'),
});

export const SlugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SlugSchema = z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .regex(SlugRegex, 'Slug must be lowercase alphanumeric with single hyphens');

export const SaudiMobileRegex = /^(?:(?:\+966|00966|0)?5\d{8}|\+[1-9]\d{6,14})$/;
export function normalizeMobile(value: string): string {
    return value
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[\s\-.()[\]]/g, '');
}
export const SaudiMobileSchema = z.preprocess(
    (val) => (typeof val === 'string' ? normalizeMobile(val) : val),
    z
        .string()
        .trim()
        .regex(SaudiMobileRegex, 'Invalid mobile number (must be Saudi 05XXXXXXXX or E.164)'),
);

export const ImageLicenseSchema = z.object({
    source: z.string(),
    reference: z.string().optional(),
    expiresAt: z.string().optional(),
});

export const ImageFieldSchema = z.object({
    url: z.string().trim().min(1, 'Image URL is required'),
    width: z.number().int().positive('Image width must be positive'),
    height: z.number().int().positive('Image height must be positive'),
    alt: MultiLanguageFieldSchema,
    license: ImageLicenseSchema.optional(),
});

export const ImageRefSchema = z.object({
    src: z.string().trim().min(1, 'Image source is required'),
    alt: z.string().default(''),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
});

export const LinkRefSchema = z.object({
    label: z.string(),
    href: z.string(),
    external: z.boolean().optional(),
});

export const ActionRefSchema = LinkRefSchema.extend({
    variant: z.enum(['primary', 'secondary', 'outline-light', 'link']).optional(),
});

export const PublicFormGuardSchema = z.object({
    consent: z.literal(true, {
        message: 'Consent is required',
    }),
    website: z
        .string()
        .max(0, 'Spam detected')
        .optional()
        .or(z.literal(''))
        .default(''),
    startedAt: z.number().int(),
    turnstileToken: z.string().optional(),
});

export const getDefaultMultiLanguageField = () =>
    MultiLanguageFieldSchema.parse({ en: '', ar: '' });

export const MediaTypeSchema = z.nativeEnum(MediaType).default(MediaType.Image);

export const WebsiteInfoSectionSchema = z.object({
    facebookUrl: urlValidation.optional().or(z.literal('')),
    instagramUrl: urlValidation.optional().or(z.literal('')),
    linkedinUrl: urlValidation.optional().or(z.literal('')),
    youtubeUrl: urlValidation.optional().or(z.literal('')),
    email: emailValidation.optional().or(z.literal('')),
    phone: z.string().optional().or(z.literal('')),
    whatsapp: z.string().optional().or(z.literal('')),
    location: urlValidation.optional().or(z.literal('')),
    address: MultiLanguageFieldSchema.optional().default({ en: '', ar: '' }),
    footerDescription: MultiLanguageFieldSchema.optional().default({ en: '', ar: '' }),
    // Branding — optional so existing rows without them still validate.
    siteName: MultiLanguageFieldSchema.optional(),
    tagline: MultiLanguageFieldSchema.optional(),
    logoUrl: urlValidation.optional().or(z.literal('')),
    faviconUrl: urlValidation.optional().or(z.literal('')),
    businessHours: MultiLanguageFieldSchema.optional(),
    mapEmbed: z.string().optional(),
});

export const getDefaultWebsiteInfo = () =>
    WebsiteInfoSectionSchema.parse({
        facebookUrl: 'https://facebook.com',
        instagramUrl: 'https://instagram.com',
        linkedinUrl: 'https://linkedin.com',
        youtubeUrl: 'https://youtube.com',
        email: 'example@example.com',
        phone: '000-000-0000',
        whatsapp: '000-000-0000',
        location: 'https://example.com',
        address: getDefaultMultiLanguageField(),
        footerDescription: getDefaultMultiLanguageField(),
        siteName: getDefaultMultiLanguageField(),
        tagline: getDefaultMultiLanguageField(),
        logoUrl: '',
        faviconUrl: '',
        businessHours: getDefaultMultiLanguageField(),
        mapEmbed: '',
    });

// Tracking IDs are interpolated into inline <script> code on every public page, so they must be
// strictly validated (a value like `');alert(1)//` would otherwise be stored XSS). Shared so the API,
// the admin form and the web layout all use one definition.
export const GTM_ID_REGEX = /^GTM-[A-Z0-9]+$/;
export const GA_ID_REGEX = /^G-[A-Z0-9]+$/;

// SMTP configuration, kept out of website-info since it's operational/credential data
// rather than public site content.
export const EmailSettingsSchema = z.object({
    smtpHost: z.string().optional().or(z.literal('')),
    smtpPort: z.coerce.number().optional(),
    smtpSecure: z.boolean().default(false),
    smtpUser: z.string().optional().or(z.literal('')),
    smtpPass: z.string().optional().or(z.literal('')),
    smtpFromEmail: emailValidation.optional().or(z.literal('')),
    smtpFromName: z.string().optional().or(z.literal('')),
});

export const getDefaultEmailSettings = (): z.infer<typeof EmailSettingsSchema> => ({
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    smtpFromEmail: '',
    smtpFromName: '',
});

export const LinkWithLabelSchema = z.object({
    label: MultiLanguageFieldSchema,
    url: urlValidation.optional().or(z.literal('')),
});

export const getDefaultLinkWithLabel = () =>
    LinkWithLabelSchema.parse({ label: getDefaultMultiLanguageField(), url: '' });

export const ReRankSchema = z.object({
    movedItems: z.array(z.object({ id: z.string(), rank: z.number() })),
});
