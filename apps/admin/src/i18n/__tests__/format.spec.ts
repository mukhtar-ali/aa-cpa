import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '../format'

describe('admin formatting', () => {
  const at = '2026-12-10T09:30:00Z'

  it('formats numbers with Arabic-Indic digits in Arabic', () => {
    expect(formatNumber(1234, 'ar')).toBe('١٬٢٣٤')
    expect(formatNumber(1234, 'en')).toBe('1,234')
  })

  it('keeps Gregorian dates in Arabic', () => {
    const text = formatDate(at, 'ar')
    expect(text).toContain('٢٠٢٦')
    expect(text).not.toContain('١٤٤٨') // not the Hijri year
    expect(formatDate(at, 'en')).toContain('2026')
  })

  it('formats date and time and currency in both languages', () => {
    expect(formatDateTime(at, 'en')).toMatch(/10 Dec 2026/)
    expect(formatDateTime(at, 'ar')).toMatch(/[٠-٩]/)
    expect(formatCurrency(5000, 'en')).toContain('5,000')
    expect(formatCurrency(5000, 'ar')).toContain('٥٬٠٠٠')
  })
})
