import { describe, expect, it } from 'vitest'
import { publishedFromStatus, scheduledFromStatus } from './table-filters'

// ADM-27: the status filter gained "Scheduled" (published, dated in the future).
describe('status facet', () => {
  it('Scheduled alone asks the API for scheduled items only', () => {
    expect(scheduledFromStatus(['scheduled'])).toBe(true)
    expect(publishedFromStatus(['scheduled'])).toBeUndefined()
  })

  it('Scheduled mixed with another status is ignored', () => {
    expect(scheduledFromStatus(['scheduled', 'draft'])).toBeUndefined()
    expect(scheduledFromStatus(['published'])).toBeUndefined()
    expect(scheduledFromStatus(undefined)).toBeUndefined()
  })

  it('Published and Draft keep working', () => {
    expect(publishedFromStatus(['published'])).toBe(true)
    expect(publishedFromStatus(['draft'])).toBe(false)
    expect(publishedFromStatus(['published', 'draft'])).toBeUndefined()
  })
})
