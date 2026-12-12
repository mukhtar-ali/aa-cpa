/** What changed between two saved versions of a page or of the pricing (feature 005, research R10). */
import { diffArrays } from 'diff'

export type DiffPart = { value: string; added?: boolean; removed?: boolean }

export type FieldChange = {
  /** Where it is, e.g. `sections.scope.body`. */
  path: string
  /** Set for text kept in two languages. */
  language?: 'ar' | 'en'
  parts: DiffPart[]
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }

/** Rich text as the words a reader sees: compared without its tags, one line per block. */
export function plainText(value: string): string {
  if (!/<[a-z/][^>]*>/i.test(value)) return value
  return value
    .replace(/<\/(p|div|li|h[1-6]|tr|blockquote)>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name])
    .replace(/\n{2,}/g, '\n')
    .trim()
}

/** Every value by its path. Rows with an `id` are matched by it, so a moved or inserted row is not read as rewritten. */
function flatten(value: unknown, path: string[] = [], out = new Map<string, string>()) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const id = (item as { id?: unknown } | null)?.id
      flatten(item, [...path, typeof id === 'string' && id ? id : String(index + 1)], out)
    })
  } else if (value && typeof value === 'object') {
    for (const [name, child] of Object.entries(value)) flatten(child, [...path, name], out)
  } else if (value !== undefined && value !== null && value !== '') {
    out.set(path.join('.'), plainText(String(value)))
  }
  return out
}

/** Whole words only, in any script: jsdiff's own word splitting breaks Arabic into letters. */
const words = (text: string) => text.match(/\s+|[^\s]+/g) ?? []

function compare(before: string, after: string): DiffPart[] {
  return diffArrays(words(before), words(after)).map((part) => ({ value: part.value.join(''), added: part.added, removed: part.removed }))
}

export function diffVersions(older: unknown, newer: unknown): FieldChange[] {
  const a = flatten(older)
  const b = flatten(newer)
  const changes: FieldChange[] = []
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const before = a.get(key) ?? ''
    const after = b.get(key) ?? ''
    if (before === after) continue
    const language = /\.(ar|en)$/.exec(key)?.[1] as 'ar' | 'en' | undefined
    changes.push({ path: language ? key.slice(0, -3) : key, language, parts: compare(before, after) })
  }
  return changes
}
