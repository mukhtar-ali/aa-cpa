const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };

/**
 * For fields the website prints as plain text. Content saved with HTML in it (the first questions were) loses the tags and
 * keeps its words; text without markup comes back unchanged apart from surrounding space.
 */
export function plainText(value: string): string {
    if (!/<\/?[a-z][^>]*>|&[a-z#0-9]+;/i.test(value)) return value;
    return value
        .replace(/<\/(p|li|div|h[1-6])>|<br\s*\/?>/gi, ' ')
        .replace(/<\/?[a-z][^>]*>/gi, '')
        .replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/gi, (_, name: string) => ENTITIES[name.toLowerCase()]!)
        .replace(/\s+/g, ' ')
        .trim();
}
