import { z } from 'zod';

/** One place an image is used. `altOverridden`: the place has its own description, which the library leaves alone. */
export const MediaUsageSchema = z.object({
    entityType: z.string(),
    entityId: z.string(),
    label: z.string(),
    fieldPath: z.string(),
    altOverridden: z.boolean(),
});

export const MediaAssetSchema = z.object({
    id: z.string(),
    url: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    width: z.number().int().nullable(),
    height: z.number().int().nullable(),
    sizeBytes: z.number().int(),
    altAr: z.string(),
    altEn: z.string(),
    uploadedByName: z.string().nullable(),
    createdAt: z.string(),
    usages: z.array(MediaUsageSchema),
});

export const MediaQuerySchema = z.object({
    q: z.string().trim().max(200).optional(),
    unused: z.enum(['true', 'false']).optional(),
    /** The id of the last image already shown. */
    cursor: z.string().optional(),
});

export const MediaPageSchema = z.object({
    items: z.array(MediaAssetSchema),
    nextCursor: z.string().nullable(),
    total: z.number().int(),
});

export const MediaAltUpdateSchema = z.object({
    altAr: z.string().trim().max(255, 'The description must not exceed 255 characters'),
    altEn: z.string().trim().max(255, 'The description must not exceed 255 characters'),
});

export const MediaAltUpdateResultSchema = z.object({
    updated: z.number().int(),
    keptOverride: z.number().int(),
});

export type MediaUsageModel = z.infer<typeof MediaUsageSchema>;
export type MediaAssetModel = z.infer<typeof MediaAssetSchema>;
export type MediaQueryModel = z.infer<typeof MediaQuerySchema>;
export type MediaPageModel = z.infer<typeof MediaPageSchema>;
export type MediaAltUpdateModel = z.infer<typeof MediaAltUpdateSchema>;
export type MediaAltUpdateResultModel = z.infer<typeof MediaAltUpdateResultSchema>;
