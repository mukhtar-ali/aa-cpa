import { BadRequestException } from '@nestjs/common';

/** The date an editor typed, or nothing when they left it empty. */
export function requestedDate(value: string | Date | null | undefined): Date | undefined {
    if (!value) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('The publish date is not a valid date.');
    return date;
}

/**
 * The publish date after an edit: the editor's date when given (a future one keeps the item hidden until then). A date the
 * editor emptied is replaced by now (published) or removed (draft). When no date is sent at all the stored one stays, and an
 * item published for the first time gets the current time.
 */
export function publishDateAfterEdit(
    requested: string | Date | null | undefined,
    willBePublished: boolean,
    existing: { publishedAt: Date | null },
): Date | null {
    const kept = requested === undefined ? existing.publishedAt : null;
    return requestedDate(requested) ?? kept ?? (willBePublished ? new Date() : null);
}
