import { z } from 'zod';
import {
    MultiLanguageFieldSchema,
    PublicFormGuardSchema,
    SaudiMobileSchema,
} from './common.schema';
import { emailValidation } from './base.schema';

// ADM-21: a negative base fee, a zero factor and unordered revenue bands were saved, and the public estimate then read
// "500 to 500 SAR". Fees must be positive amounts, factors positive multipliers, bands in increasing order.
const positiveFee = z.number().positive('Must be more than 0');
const positiveFactor = z.number().positive('A factor must be more than 0').max(100, 'A factor cannot be more than 100');

export const EstimatorOptionSchema = z.object({
    id: z.string(),
    label: MultiLanguageFieldSchema,
    value: z.union([z.string(), z.number()]),
    factor: positiveFactor.optional(),
});

export const EstimatorQuestionSchema = z.object({
    id: z.string(),
    title: MultiLanguageFieldSchema,
    subtitle: MultiLanguageFieldSchema.optional(),
    type: z.enum(['select', 'radio', 'number']),
    options: z.array(EstimatorOptionSchema).default([]),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().optional(),
    unit: MultiLanguageFieldSchema.optional(),
}).refine((q) => q.min === undefined || q.max === undefined || q.min <= q.max, {
    message: 'The minimum cannot be more than the maximum',
    path: ['max'],
});

export const EstimatorPricingRulesSchema = z.object({
    serviceBases: z.record(z.string(), positiveFee).default({}),
    revenueBands: z
        .array(
            z.object({
                maxRevenue: positiveFee,
                factor: positiveFactor,
            }),
        )
        .default([])
        .refine((bands) => bands.every((band, i) => i === 0 || band.maxRevenue > (bands[i - 1]?.maxRevenue ?? 0)), {
            message: 'Revenue bands must go from the smallest to the largest maximum revenue',
        }),
    /** Factor per revenue answer, for revenue questions whose answers are not amounts. */
    revenueBandFactors: z.record(z.string(), positiveFactor).optional(),
    entityFactors: z.record(z.string(), positiveFactor).default({}),
    booksFactors: z.record(z.string(), positiveFactor).default({}),
});

export const EstimatorConfigSchema = z.object({
    status: z.enum(['draft', 'approved']).default('draft'),
    currency: z.string().default('SAR'),
    spreadPercent: z.number().min(0, 'Cannot be negative').max(100, 'Cannot be more than 100').default(15),
    roundingTo: positiveFee.default(500),
    disclaimer: MultiLanguageFieldSchema,
    labels: z.record(z.string(), MultiLanguageFieldSchema).optional(),
    questions: z.array(EstimatorQuestionSchema).default([]),
    pricing: EstimatorPricingRulesSchema.optional(),
});

export const EstimatorOptionWebSchema = z.object({
    id: z.string(),
    label: z.string(),
    value: z.union([z.string(), z.number()]),
});

export const EstimatorQuestionWebSchema = z.object({
    id: z.string(),
    title: z.string(),
    subtitle: z.string().optional(),
    type: z.enum(['select', 'radio', 'number']),
    options: z.array(EstimatorOptionWebSchema).default([]),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().optional(),
    unit: z.string().optional(),
});

export const EstimatorPublicSchema = z.object({
    currency: z.string(),
    disclaimer: z.string(),
    questions: z.array(EstimatorQuestionWebSchema),
    labels: z.record(z.string(), z.string()).optional(),
});

export const EstimateRequestSchema = z.object({
    answers: z.record(z.string(), z.union([z.string(), z.number()])),
});

export const EstimateResponseSchema = z.object({
    min: z.number(),
    max: z.number(),
    currency: z.string().default('SAR'),
    disclaimer: z.string(),
    isDraft: z.boolean().optional(),
});

export const QuoteRequestSchema = PublicFormGuardSchema.extend({
    answers: z.record(z.string(), z.union([z.string(), z.number()])),
    range: z.object({
        min: z.number(),
        max: z.number(),
        currency: z.string().default('SAR'),
    }),
    fullName: z.string().min(1, 'Full name is required').max(100),
    company: z.string().max(150).optional().or(z.literal('')),
    mobile: SaudiMobileSchema,
    email: emailValidation,
    landingPath: z.string().max(500).optional().or(z.literal('')),
});
