import { z } from 'zod';
import {
    ArabicRequiredSchema,
    getDefaultMultiLanguageField,
    ImageFieldSchema,
    MultiLanguageFieldSchema,
    optionalRows,
    PublicFormGuardSchema,
    ContentTitleSchema,
    MetaTitleSchema,
    SaudiMobileSchema,
    SlugSchema,
} from './common.schema';
import { csvList, PaginationParamsSchema, queryBoolean } from './pagination.schema';
import { emailValidation, urlValidation } from './base.schema';

export const EmploymentTypeSchema = z.enum([
    'full_time',
    'part_time',
    'contract',
    'internship',
    'cooperative_training',
]);

export const JobDepartmentFormSchema = z.object({
    slug: SlugSchema,
    name: MultiLanguageFieldSchema,
    order: z.number().int().default(0),
});

export const JobDepartmentAdminSchema = JobDepartmentFormSchema.extend({
    id: z.string(),
    createdAt: z.union([z.string(), z.date()]),
    updatedAt: z.union([z.string(), z.date()]),
    _count: z.object({ jobs: z.number().int() }).optional(),
});

export const JobDepartmentWebSchema = z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
});

export const JobBenefitItemSchema = z
    .object({
        title: MultiLanguageFieldSchema,
        body: MultiLanguageFieldSchema,
    })
    // A fully empty row is dropped; anything filled in needs the Arabic title.
    .refine((b) => b.title.ar.trim() || !(b.title.en.trim() || b.body.ar.trim() || b.body.en.trim()), {
        message: 'The Arabic benefit title is required',
        path: ['title', 'ar'],
    });

export const JobTranslationSchema = z.object({
    title: ContentTitleSchema,
    summary: MultiLanguageFieldSchema,
    body: MultiLanguageFieldSchema,
    location: MultiLanguageFieldSchema.optional(),
    /** How long a traineeship or contract lasts. */
    duration: MultiLanguageFieldSchema.optional(),
    metaTitle: MetaTitleSchema.optional(),
    metaDescription: MultiLanguageFieldSchema.optional(),
    keywords: MultiLanguageFieldSchema.optional(),
});

/** The job form's fields; `JobFormSchema` adds the rules that look at several of them. */
const JobFormFields = JobTranslationSchema.extend({
    slug: SlugSchema.optional(),
    departmentId: z.string().min(1, 'Department is required'),
    officeId: z.string().optional().nullable(),
    employmentType: EmploymentTypeSchema,
    experienceMin: z.number().int().min(0, 'Experience cannot be negative').optional().nullable(),
    experienceMax: z.number().int().min(0, 'Experience cannot be negative').optional().nullable(),
    closesAt: z.union([z.string(), z.date()]).optional().nullable(),
    // Rows left empty are dropped, not saved as blank bullets; a row needs its Arabic text (ADM-22).
    responsibilities: optionalRows(ArabicRequiredSchema, (item) => item.ar || item.en),
    requirements: optionalRows(ArabicRequiredSchema, (item) => item.ar || item.en),
    benefits: optionalRows(JobBenefitItemSchema, (b) => b.title.ar || b.title.en),
    order: z.number().int().default(0),
    isPublished: z.boolean().default(false),
    publishedAt: z.union([z.string(), z.date()]).optional().nullable(),
    ogImage: z.union([urlValidation, ImageFieldSchema, z.literal('')]).optional().nullable(),
    noindex: z.boolean().default(false).optional(),
});

const startOfTodayUtc = () => {
    const now = new Date();
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
};

export const JobFormSchema = JobFormFields.superRefine((job, ctx) => {
    if (job.experienceMin != null && job.experienceMax != null && job.experienceMin > job.experienceMax) {
        ctx.addIssue({
            code: 'custom',
            path: ['experienceMax'],
            message: 'Maximum experience cannot be lower than the minimum',
        });
    }
    if (job.isPublished && job.closesAt) {
        const closes = new Date(job.closesAt).getTime();
        if (Number.isFinite(closes) && closes < startOfTodayUtc()) {
            ctx.addIssue({
                code: 'custom',
                path: ['closesAt'],
                message: 'A published job cannot close in the past: change the date or unpublish the job',
            });
        }
    }
});

export const getDefaultJobForm = (): z.infer<typeof JobFormSchema> => ({
    title: getDefaultMultiLanguageField(),
    summary: getDefaultMultiLanguageField(),
    body: getDefaultMultiLanguageField(),
    location: getDefaultMultiLanguageField(),
    duration: getDefaultMultiLanguageField(),
    metaTitle: getDefaultMultiLanguageField(),
    metaDescription: getDefaultMultiLanguageField(),
    keywords: getDefaultMultiLanguageField(),
    slug: undefined,
    departmentId: '',
    officeId: null,
    employmentType: 'full_time',
    experienceMin: null,
    experienceMax: null,
    closesAt: null,
    responsibilities: [],
    requirements: [],
    benefits: [],
    order: 0,
    isPublished: false,
    publishedAt: null,
    ogImage: '',
    noindex: false,
});

export const JobAdminSchema = JobFormFields.extend({
    id: z.string(),
    createdAt: z.union([z.string(), z.date()]),
    updatedAt: z.union([z.string(), z.date()]),
    department: JobDepartmentAdminSchema.optional(),
    office: z.any().optional().nullable(),
    _count: z.object({ applications: z.number().int() }).optional(),
    translationStatus: z
        .object({
            ar: z.enum(['complete', 'partial', 'missing']),
            en: z.enum(['complete', 'partial', 'missing']),
        })
        .optional(),
});

export const JobSummaryWebSchema = z.object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    department: z.string(),
    city: z.string(),
    contract: z.string(),
    experience: z.string(),
    duration: z.string().optional(),
    summary: z.string().optional(),
    closesAt: z.string().optional(),
    /** The day the job went live (Figma 514:3194 shows it on the job page). */
    postedAt: z.string().optional(),
    href: z.string().optional(),
});

export const JobDetailWebSchema = JobSummaryWebSchema.extend({
    body: z.string(),
    responsibilities: z.array(z.string()),
    requirements: z.array(z.string()),
    benefits: z
        .array(
            z.object({
                title: z.string(),
                body: z.string(),
            }),
        )
        .optional(),
    similarJobs: z.array(JobSummaryWebSchema).optional(),
    isOpen: z.boolean().default(true),
    seo: z.any().optional(),
    isFallback: z.boolean().optional(),
});

export const JobQuerySchema = PaginationParamsSchema.extend({
    isPublished: queryBoolean,
    /** Admin list: only jobs that are published but dated in the future (ADM-27). */
    scheduled: queryBoolean,
    departmentId: z.string().optional(),
    department: z.string().optional(),
    employmentType: csvList(EmploymentTypeSchema),
    officeId: z.string().optional(),
    q: z.string().optional(),
});

export const JobApplicationStatusEnum = z.enum([
    'pending',
    'reviewed',
    'shortlisted',
    'interview',
    'offer',
    'hired',
    'rejected',
]);

type ApplicationStatus = z.infer<typeof JobApplicationStatusEnum>;

/**
 * The statuses an application may move to from each status: one step forward, or rejected. Shared by every API route
 * and the admin's status menu (ADM-09: the menu offered, and the old route accepted, Pending → Hired).
 */
export const JOB_APPLICATION_STATUS_TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
    pending: ['reviewed', 'rejected'],
    reviewed: ['shortlisted', 'rejected'],
    shortlisted: ['interview', 'rejected'],
    interview: ['offer', 'rejected'],
    offer: ['hired', 'rejected'],
    hired: ['rejected'],
    rejected: [],
};

export function canMoveApplicationStatus(from: string, to: string): boolean {
    if (from === to) return true;
    return (JOB_APPLICATION_STATUS_TRANSITIONS[from as ApplicationStatus] ?? []).includes(to as ApplicationStatus);
}

export const JobApplicationSchema = PublicFormGuardSchema.extend({
    fullName: z.string().min(1, 'Full name is required').max(100),
    email: emailValidation,
    mobile: SaudiMobileSchema,
    linkedinUrl: z.string().url().optional().or(z.literal('')),
    motivation: z.string().max(2000).optional().or(z.literal('')),
});

export const JobApplicationFormSchema = JobApplicationSchema;

/** A new manual order for the job postings: each job once, with its position (ADM-28). */
export const JobReorderSchema = z
    .object({
        items: z
            .array(z.object({ id: z.string().min(1).max(64), order: z.number().int().min(0).max(1_000_000) }))
            .min(1)
            .max(500),
    })
    .refine((body) => new Set(body.items.map((i) => i.id)).size === body.items.length, {
        message: 'Each job can appear only once',
        path: ['items'],
    });
export type JobReorderModel = z.infer<typeof JobReorderSchema>;

export const JobApplicationStatusSchema = z.object({
    status: JobApplicationStatusEnum,
    assignedToId: z.string().optional().nullable(),
    notes: z.string().optional(),
});

export const JobApplicationNoteSchema = z.object({
    authorId: z.string(),
    /** Filled in by the admin detail endpoint. */
    authorName: z.string().optional(),
    body: z.string(),
    at: z.union([z.string(), z.date()]),
});

export const JobApplicationAdminSchema = z.object({
    id: z.string(),
    jobId: z.string(),
    job: z
        .object({
            id: z.string(),
            title: MultiLanguageFieldSchema,
        })
        .optional(),
    fullName: z.string(),
    email: z.string(),
    mobile: z.string(),
    linkedinUrl: z.string().optional().nullable(),
    motivation: z.string().optional().nullable(),
    /** Never sent by the admin API (the CV is only opened through the logged /resume endpoint). */
    resumeKey: z.string().optional(),
    resumeName: z.string(),
    resumeSize: z.number(),
    language: z.string(),
    status: JobApplicationStatusEnum,
    assignedToId: z.string().optional().nullable(),
    /** Deprecated: no longer returned; open CVs through GET /api/admin/applications/:id/resume. */
    resumeUrl: z.string().optional(),
    /** Detail only: the applicant's consent (FR-041). */
    consentRecord: z
        .object({
            ipHash: z.string(),
            policyVersion: z.string(),
            consentedAt: z.union([z.string(), z.date()]),
            userAgent: z.string().optional(),
        })
        .optional()
        .nullable(),
    assignedTo: z
        .object({
            id: z.string(),
            name: z.string(),
        })
        .optional()
        .nullable(),
    notes: z.array(JobApplicationNoteSchema).default([]),
    createdAt: z.union([z.string(), z.date()]),
    updatedAt: z.union([z.string(), z.date()]),
});

export const JobApplicationQuerySchema = PaginationParamsSchema.extend({
    jobId: z.string().optional(),
    status: JobApplicationStatusEnum.optional(),
    q: z.string().optional(),
});

export const CareersPageWorkFieldSchema = z.object({
    title: MultiLanguageFieldSchema,
    description: MultiLanguageFieldSchema,
});

export const CareersPageSettingsSchema = z.object({
    heroImage: z.string().optional().or(z.literal('')),
    heroTitle: MultiLanguageFieldSchema,
    heroDescription: MultiLanguageFieldSchema,
    whyTitle: MultiLanguageFieldSchema,
    whyDescription: MultiLanguageFieldSchema,
    whyImage: z.string().optional().or(z.literal('')),
    workFields: z.array(CareersPageWorkFieldSchema).default([]),
    ctaTitle: MultiLanguageFieldSchema,
    ctaDescription: MultiLanguageFieldSchema,
    ctaImage: z.string().optional().or(z.literal('')),
    notificationEmail: z.string().optional().or(z.literal('')),
});

export const getDefaultCareersPageSettings = (): z.infer<typeof CareersPageSettingsSchema> => ({
    heroImage: '',
    heroTitle: getDefaultMultiLanguageField(),
    heroDescription: getDefaultMultiLanguageField(),
    whyTitle: getDefaultMultiLanguageField(),
    whyDescription: getDefaultMultiLanguageField(),
    whyImage: '',
    workFields: [],
    ctaTitle: getDefaultMultiLanguageField(),
    ctaDescription: getDefaultMultiLanguageField(),
    ctaImage: '',
    notificationEmail: '',
});

