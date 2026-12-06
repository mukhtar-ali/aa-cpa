import { describe, expect, it } from 'vitest'
import { displayTitle, isEnglishMissing } from './display-title'

// ADM-28: lists showed only the English title (or the slug) and never said the English text was missing.
describe('list titles', () => {
  it('prefers English, then Arabic, then the slug', () => {
    expect(displayTitle({ ar: 'عنوان', en: 'Title' }, 's')).toBe('Title')
    expect(displayTitle({ ar: 'عنوان', en: '  ' }, 's')).toBe('عنوان')
    expect(displayTitle({ ar: '', en: '' }, 's')).toBe('s')
    expect(displayTitle(undefined, 's')).toBe('s')
  })
  it('flags a missing English title, including blanks', () => {
    expect(isEnglishMissing({ ar: 'عنوان', en: '' })).toBe(true)
    expect(isEnglishMissing({ ar: 'عنوان', en: '   ' })).toBe(true)
    expect(isEnglishMissing({ ar: 'عنوان' })).toBe(true)
    expect(isEnglishMissing({ ar: 'عنوان', en: 'Title' })).toBe(false)
  })
})
