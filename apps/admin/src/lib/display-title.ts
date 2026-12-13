type Bilingual = { ar?: string | null; en?: string | null } | null | undefined

/** The title a list shows: English when there is one, otherwise the Arabic title, then the slug (ADM-28). */
export function displayTitle(title: Bilingual, slug: string | undefined): string {
  return title?.en?.trim() || title?.ar?.trim() || slug || ''
}

/** The English title is empty: the website falls back to Arabic on /en, and the list says so. */
export function isEnglishMissing(title: Bilingual): boolean {
  return !title?.en?.trim()
}
