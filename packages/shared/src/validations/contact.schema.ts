import { z } from 'zod';
import {
    MultiLanguageFieldSchema,
    PublicFormGuardSchema,
    SaudiMobileSchema,
} from './common.schema';
import { csvList, PaginationParamsSchema } from './pagination.schema';
import { emailValidation } from './base.schema';

export const LeadStatusSchema = z.enum([
    'new',
    'contacted',
    'qualified',
    'closed',
    'spam',
]);

export const LeadSourceSchema = z.enum([
    'contact',
    'estimator',
    'service_page',
    'quote',
]);

export const ContactRequestSchema = PublicFormGuardSchema.extend({
    fullName: z.string().min(1, 'Full name is required').max(100),
    company: z.string().max(150).optional().or(z.literal('')),
    mobile: SaudiMobileSchema,
    email: emailValidation,
    serviceId: z.string().optional().nullable().or(z.literal('')),
    message: z.string().min(10, 'Message must be at least 10 characters').max(3000),
    landingPath: z.string().max(500).optional().or(z.literal('')),
});

export const ContactFormSchema = ContactRequestSchema;

/** The "get a quote" popup: the visitor picks the service they want; further details are optional. */
export const ServiceQuoteRequestSchema = ContactRequestSchema.extend({
    serviceId: z.string().min(1, 'Choose a service'),
    message: z.string().max(3000).optional().or(z.literal('')),
});

export const LeadNoteSchema = z.object({
    /** Filled in by the admin detail endpoint. */
    authorName: z.string().optional(),
    authorId: z.string(),
    body: z.string().min(1, 'Note body is required'),
    at: z.union([z.string(), z.date()]),
});

export const LeadUpdateSchema = z.object({
    status: LeadStatusSchema.optional(),
    assignedToId: z.string().optional().nullable(),
});

export const LeadActivityTypeSchema = z.enum(['status', 'assignment', 'note', 'follow_up']);

/** One entry of a lead's history. For `assignment`, `from`/`to` are user ids and the names come alongside. */
export const LeadActivitySchema = z.object({
    id: z.string(),
    type: LeadActivityTypeSchema,
    from: z.string().nullable(),
    to: z.string().nullable(),
    fromName: z.string().optional(),
    toName: z.string().optional(),
    /** The text of a note. */
    body: z.string().optional(),
    actorName: z.string(),
    at: z.union([z.string(), z.date()]),
});

export const LeadFollowUpSchema = z.object({
    channel: z.enum(['whatsapp', 'email']),
});

export type LeadActivityModel = z.infer<typeof LeadActivitySchema>;
export type LeadFollowUpChannel = z.infer<typeof LeadFollowUpSchema>['channel'];

export const ConsentRecordSummarySchema = z.object({
    ipHash: z.string(),
    policyVersion: z.string(),
    consentedAt: z.union([z.string(), z.date()]),
    userAgent: z.string().optional(),
});

export const LeadAdminSchema = z.object({
    id: z.string(),
    fullName: z.string(),
    company: z.string().optional().nullable(),
    mobile: z.string(),
    email: z.string(),
    serviceId: z.string().optional().nullable(),
    service: z
        .object({
            id: z.string(),
            title: MultiLanguageFieldSchema,
        })
        .optional()
        .nullable(),
    message: z.string().optional().nullable(),
    source: LeadSourceSchema,
    estimatorAnswers: z.record(z.string(), z.any()).optional().nullable(),
    estimatedRange: z
        .object({
            min: z.number(),
            max: z.number(),
            currency: z.string(),
        })
        .optional()
        .nullable(),
    language: z.string(),
    landingPath: z.string().optional().nullable(),
    status: LeadStatusSchema,
    assignedToId: z.string().optional().nullable(),
    assignedTo: z
        .object({
            id: z.string(),
            username: z.string(),
        })
        .optional()
        .nullable(),
    notes: z.array(LeadNoteSchema).default([]),
    consentRecord: ConsentRecordSummarySchema.optional().nullable(),
    createdAt: z.union([z.string(), z.date()]),
    updatedAt: z.union([z.string(), z.date()]),
});

const dateQueryParam = z.preprocess(
    (val) => (val === '' ? undefined : val),
    z
        .string()
        .refine((val) => !isNaN(Date.parse(val)), {
            message: 'Invalid date format',
        })
        .optional(),
);

const toLower = (val: unknown) => (typeof val === 'string' ? val.toLowerCase() : val);
const queryLeadStatusSchema = z.preprocess(toLower, LeadStatusSchema);
const queryLeadSourceSchema = z.preprocess(toLower, LeadSourceSchema);

export const LeadQuerySchema = PaginationParamsSchema.extend({
    status: csvList(queryLeadStatusSchema),
    source: csvList(queryLeadSourceSchema),
    serviceId: z.string().optional(),
    assignedToId: z.string().optional(),
    from: dateQueryParam,
    to: dateQueryParam,
    q: z.string().optional(),
});

export const ContactQuerySchema = LeadQuerySchema;
export const ContactStatusSchema = z.object({
    status: LeadStatusSchema,
});

export const ContactUsHeroSchema = z.object({
    backgroundImage: z.any().optional(),
    title: MultiLanguageFieldSchema,
    subtitle: MultiLanguageFieldSchema,
});

export const ContactUsFormSchema = z.object({
    title: MultiLanguageFieldSchema,
    description: MultiLanguageFieldSchema,
});

export const getContactHeroSection = (): z.infer<typeof ContactUsHeroSchema> => ({
    title: { ar: '', en: '' },
    subtitle: { ar: '', en: '' },
    backgroundImage: undefined,
});

export const getContactFormSection = (): z.infer<typeof ContactUsFormSchema> => ({
    title: { ar: '', en: '' },
    description: { ar: '', en: '' },
});
