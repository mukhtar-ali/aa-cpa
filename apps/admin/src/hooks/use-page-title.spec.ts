import { describe, expect, it } from 'vitest'
import { pageTitle } from './use-page-title'

// ADM-37: every page used to share the same generic site title.
describe('pageTitle', () => {
  it('puts the screen first', () => expect(pageTitle('Redirects')).toBe('Redirects | AlShubayshiri Admin'))
  it('falls back to the site name', () => {
    expect(pageTitle()).toBe('AlShubayshiri Admin')
    expect(pageTitle('')).toBe('AlShubayshiri Admin')
  })
})
