import { describe, expect, it } from 'vitest'
import { NewsFormSchema } from '@repo/shared'
import { coverImageForForm, coverImageForInput } from '../cover-image'

const stored = {
  url: 'https://cdn.example.com/cover.webp',
  width: 1536,
  height: 864,
  alt: { ar: 'اجتماع', en: 'A meeting' },
  license: { source: 'client photo' },
}
const saved = (value: unknown) => NewsFormSchema.shape.thumbnail.parse(coverImageForForm(value))

describe('article cover picture', () => {
  it('saving without touching it keeps the size, the descriptions and the licence', () => {
    expect(saved(stored)).toEqual(stored)
  })

  it('an address saved on its own stays as it was, and is shown in the picture box', () => {
    expect(saved('/uploads/old.webp')).toBe('/uploads/old.webp')
    expect(coverImageForInput('/uploads/old.webp')).toEqual({ url: '/uploads/old.webp', alt: { ar: '', en: '' } })
  })

  it('no picture is an empty value and an empty box', () => {
    for (const none of [null, undefined, '']) {
      expect(saved(none)).toBe('')
      expect(coverImageForInput(coverImageForForm(none))).toBeNull()
    }
  })

  it('a stored picture missing its size or descriptions can still be saved', () => {
    expect(saved({ url: '/uploads/partial.webp' })).toEqual({
      url: '/uploads/partial.webp',
      width: 1200,
      height: 800,
      alt: { ar: '', en: '' },
    })
  })
})
