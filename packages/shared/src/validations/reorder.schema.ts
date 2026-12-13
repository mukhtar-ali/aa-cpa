import { z } from 'zod';

/**
 * A new manual order for one collection (feature 005, Story 2). `expected` is the order of ids the editor loaded; when
 * it no longer matches what is saved (someone else added, removed or moved an item meanwhile) the API answers 409 with
 * `ReorderConflictSchema` instead of overwriting their change.
 */
export const ReorderRequestSchema = z
    .object({
        items: z
            .array(z.object({ id: z.string().min(1).max(64), order: z.number().int().min(0).max(1_000_000) }))
            .min(1)
            .max(500),
        expected: z.array(z.string().min(1).max(64)).max(500).optional(),
    })
    .refine((body) => new Set(body.items.map((i) => i.id)).size === body.items.length, {
        message: 'Each item can appear only once',
        path: ['items'],
    });
export type ReorderRequest = z.infer<typeof ReorderRequestSchema>;

export const ReorderConflictSchema = z.object({ currentIds: z.array(z.string()) });
export type ReorderConflict = z.infer<typeof ReorderConflictSchema>;
