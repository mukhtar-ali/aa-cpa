/** Adding files to the library: a new upload, or an image the content already mentions (the one-off backfill). */
import { extname } from 'node:path';
import type { ResourceService } from '@/resource/resource.service';
import { downloadNameFromKey, UPLOAD_KEY_PREFIX } from '@/resource/storage/storage-keys';
import { scanContent, type AltText, type ImageReference, type KeyOfUrl } from './media-scanner';

const MIME_TYPES: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
};

/** The key of an uploaded public image, or undefined for anything else: private files never enter the library. */
export function imageKeyOf(resource: ResourceService): KeyOfUrl {
    return (url) => {
        if (url.length > 500) return undefined;
        const key = resource.keyFromStoredUrl(url);
        return key?.startsWith(UPLOAD_KEY_PREFIX) && MIME_TYPES[extname(key).toLowerCase()] ? key : undefined;
    };
}

export async function addAsset(
    db: any,
    resource: ResourceService,
    image: { url: string; width?: number; height?: number; alt?: AltText; uploadedById?: string },
) {
    const key = imageKeyOf(resource)(image.url);
    if (!key) return null;
    const sizeBytes = await resource.sizeOfKey(key);
    return db.mediaAsset.upsert({
        where: { url: image.url },
        update: {},
        create: {
            url: image.url,
            storageKey: key,
            fileName: downloadNameFromKey(key).slice(0, 255),
            mimeType: MIME_TYPES[extname(key).toLowerCase()],
            width: image.width ?? null,
            height: image.height ?? null,
            sizeBytes,
            altAr: image.alt?.ar.slice(0, 255) ?? '',
            altEn: image.alt?.en.slice(0, 255) ?? '',
            uploadedById: image.uploadedById ?? null,
        },
    });
}

/** The first description any place gives an image. */
export function firstAlt(references: ImageReference[]): AltText | undefined {
    return references.map((r) => r.alt).find((alt): alt is AltText => typeof alt === 'object' && Boolean(alt.ar || alt.en));
}

/**
 * Adds every image the content already uses that the library does not have (FR-035). Safe to run again. A file that
 * is missing from storage is reported, not added.
 */
export async function backfillMedia(db: any, resource: ResourceService) {
    const byKey = new Map<string, ImageReference[]>();
    for (const reference of await scanContent(db, imageKeyOf(resource))) {
        byKey.set(reference.key, [...(byKey.get(reference.key) ?? []), reference]);
    }
    const known = new Set<string>(
        (await db.mediaAsset.findMany({ select: { storageKey: true } })).map((a: { storageKey: string }) => a.storageKey),
    );

    const missing: string[] = [];
    let added = 0;
    for (const [key, references] of byKey) {
        if (known.has(key)) continue;
        const sized = references.find((r) => r.width && r.height);
        try {
            await addAsset(db, resource, { url: references[0].url, width: sized?.width, height: sized?.height, alt: firstAlt(references) });
            added += 1;
        } catch (error) {
            missing.push(`${references[0].url} (${(error as Error).message})`);
        }
    }
    return { added, alreadyThere: [...byKey.keys()].filter((key) => known.has(key)).length, missing };
}
