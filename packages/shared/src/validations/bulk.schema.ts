import { z } from 'zod';
import { LeadStatusSchema } from './contact.schema';
import { JobApplicationStatusEnum } from './job.schema';

const ids = z
    .array(z.string().min(1))
    .min(1, 'Choose at least one item')
    .max(200, 'Change at most 200 items at a time')
    .transform((list) => [...new Set(list)]);

/** Status and/or assignee for several leads at once (feature 005, Story 6). `assignedToId: null` unassigns. */
export const BulkLeadUpdateSchema = z
    .object({
        ids,
        status: LeadStatusSchema.optional(),
        assignedToId: z.string().min(1).nullable().optional(),
    })
    .refine((value) => value.status !== undefined || value.assignedToId !== undefined, {
        message: 'Choose a status or an assignee',
        path: ['status'],
    });

export const BulkApplicationUpdateSchema = z.object({
    ids,
    status: JobApplicationStatusEnum,
});

export const BulkResultSchema = z.object({
    results: z.array(z.object({ id: z.string(), ok: z.boolean(), error: z.string().optional() })),
});

export type BulkLeadUpdateModel = z.infer<typeof BulkLeadUpdateSchema>;
export type BulkApplicationUpdateModel = z.infer<typeof BulkApplicationUpdateSchema>;
export type BulkResultModel = z.infer<typeof BulkResultSchema>;
