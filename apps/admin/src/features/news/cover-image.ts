import type { NewsFormModel } from '@repo/shared'
import type { ImageValue } from '@/components/cms/form/ImageInput'

/** Used when a stored picture carries no size. */
const DEFAULT_SIZE = { width: 1200, height: 800 }

/**
 * The stored cover picture as the article form keeps it: whole, so that saving never drops its size, descriptions or
 * licence. Records saved with only an address stay that way until the picture is changed.
 */
export function coverImageForForm(stored: unknown): NewsFormModel['thumbnail'] {
  if (typeof stored === 'string') return stored
  const image = stored as Partial<ImageValue> | null | undefined
  if (!image?.url) return ''
  return {
    ...DEFAULT_SIZE,
    ...image,
    url: image.url,
    alt: { ar: image.alt?.ar ?? '', en: image.alt?.en ?? '' },
  }
}

/** The form value as the picture box shows it. */
export function coverImageForInput(value: unknown): ImageValue | null {
  if (typeof value === 'string') return value ? { url: value, alt: { ar: '', en: '' } } : null
  return (value as ImageValue | null | undefined) ?? null
}
