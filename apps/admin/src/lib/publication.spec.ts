import { describe, expect, it } from 'vitest'
import { publicationStatus, riyadhDay, riyadhMidnight } from './publication'

// ADM-27: a future-dated article said "Published", and a picked day was stored as 03:00 Riyadh time.
const now = new Date('2026-12-05T10:00:00Z')

describe('publicationStatus', () => {
  it('is Draft when unpublished, whatever the date', () => {
    expect(publicationStatus({ isPublished: false, publishedAt: '2027-01-01T00:00:00Z' }, now)).toBe('draft')
  })
  it('is Scheduled when published with a date ahead', () => {
    expect(publicationStatus({ isPublished: true, publishedAt: '2026-12-06T00:00:00Z' }, now)).toBe('scheduled')
  })
  it('is Published with no date, a past date, or this very moment', () => {
    expect(publicationStatus({ isPublished: true }, now)).toBe('published')
    expect(publicationStatus({ isPublished: true, publishedAt: null }, now)).toBe('published')
    expect(publicationStatus({ isPublished: true, publishedAt: '2026-12-01T00:00:00Z' }, now)).toBe('published')
    expect(publicationStatus({ isPublished: true, publishedAt: now }, now)).toBe('published')
  })
  it('treats an unreadable date as Published rather than hiding the item', () => {
    expect(publicationStatus({ isPublished: true, publishedAt: 'nonsense' }, now)).toBe('published')
  })
})

describe('Riyadh days', () => {
  it('picked day -> stored instant -> same day back', () => {
    const stored = riyadhMidnight('2026-12-06')
    expect(new Date(stored).toISOString()).toBe('2026-12-05T21:00:00.000Z')
    expect(riyadhDay(stored)).toBe('2026-12-06')
  })
  it('shows an old value stored as midnight UTC on its own day', () => {
    expect(riyadhDay('2026-12-06T00:00:00.000Z')).toBe('2026-12-06')
  })
  it('is empty for no or unreadable values', () => {
    expect(riyadhDay(null)).toBe('')
    expect(riyadhDay('nonsense')).toBe('')
  })
})
