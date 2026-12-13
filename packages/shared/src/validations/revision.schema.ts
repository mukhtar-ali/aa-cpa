import { z } from 'zod';

/** The page content that keeps a history (feature 005, Story 9): the legal pages and the estimator pricing. */
export const REVISIONED_SECTION_TYPES = ['legal-privacy', 'legal-terms', 'legal-accessibility', 'estimator-config'] as const;
/** How many versions of each are kept. */
export const REVISION_LIMIT = 50;

export const isRevisionedSection = (type: string) => (REVISIONED_SECTION_TYPES as readonly string[]).includes(type);

export const RevisionSummarySchema = z.object({
    id: z.string(),
    createdAt: z.string(),
    /** Empty for the content as it was before history started. */
    actorName: z.string().nullable(),
    restoredFromId: z.string().nullable(),
});

export const RevisionListSchema = z.object({ items: z.array(RevisionSummarySchema) });

export const RevisionDetailSchema = RevisionSummarySchema.extend({ data: z.unknown() });

export const RevisionRestoreResultSchema = z.object({ data: z.unknown() });

export type RevisionSummaryModel = z.infer<typeof RevisionSummarySchema>;
export type RevisionListModel = z.infer<typeof RevisionListSchema>;
export type RevisionDetailModel = z.infer<typeof RevisionDetailSchema>;
export type RevisionRestoreResultModel = z.infer<typeof RevisionRestoreResultSchema>;
