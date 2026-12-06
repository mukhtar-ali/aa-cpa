import { describe, expect, it } from 'vitest'
import { pageTitle } from './use-page-title'

// ADM-37: every page was titled "Admin Panel".
describe('pageTitle', () => {
  it('puts the screen first', () => expect(pageTitle('Redirects')).toBe('Redirects | Admin Panel'))
  it('falls back to the site name', () => {
    expect(pageTitle()).toBe('Admin Panel')
    expect(pageTitle('')).toBe('Admin Panel')
  })
})
