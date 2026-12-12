import { describe, expect, it } from 'vitest'
import { DEFAULT_FOLLOW_UP_TEMPLATES as templates } from '@repo/shared'
import { mailtoUrl, toE164Saudi, whatsappUrl } from './follow-up'

const lead = { fullName: 'Sara Ali', mobile: '+966551234567', email: 'sara@example.com', language: 'en', service: { id: 's', title: { ar: 'المراجعة', en: 'Audit' } } }

describe('toE164Saudi', () => {
  it.each(['0551234567', '551234567', '966551234567', '+966551234567', '00966551234567', '+966 055 123 4567', '055-123-4567'])('reads %s', (value) => {
    expect(toE164Saudi(value)).toBe('966551234567')
  })
  it('keeps other countries only when written internationally', () => {
    expect(toE164Saudi('+201001234567')).toBe('201001234567')
    expect(toE164Saudi('00971501234567')).toBe('971501234567')
    expect(toE164Saudi('01001234567')).toBeNull()
  })
  it('refuses what is not a number', () => {
    for (const value of ['', null, undefined, '123', 'call me']) expect(toE164Saudi(value)).toBeNull()
  })
})

describe('follow-up links', () => {
  it('greets the lead in their language with their name and service', () => {
    const url = whatsappUrl(lead, templates)!
    expect(url.startsWith('https://wa.me/966551234567?text=')).toBe(true)
    expect(decodeURIComponent(url)).toContain('Hello Sara Ali')
    expect(decodeURIComponent(url)).toContain('about Audit')
    expect(decodeURIComponent(whatsappUrl({ ...lead, language: 'ar' }, templates)!)).toContain('حول المراجعة')
  })
  it('has a subject and a greeting in an email', () => {
    const url = mailtoUrl(lead, templates)!
    expect(url.startsWith('mailto:sara@example.com?subject=Your%20request%20about%20Audit&body=')).toBe(true)
    expect(decodeURIComponent(url)).toContain('Hello Sara Ali,\r\n\r\n')
  })
  it('reads well without a service, and does not expand what a visitor typed', () => {
    const url = decodeURIComponent(whatsappUrl({ ...lead, fullName: '{service} $&', service: null }, templates)!)
    expect(url).toContain('Hello {service} $&,')
    expect(url).toContain('about our services')
  })
  it('offers nothing without a number or an address, and an address cannot add headers', () => {
    expect(whatsappUrl({ ...lead, mobile: '' }, templates)).toBeNull()
    expect(mailtoUrl({ ...lead, email: '' }, templates)).toBeNull()
    expect(mailtoUrl({ ...lead, email: 'a@b.com?bcc=x@y.com' }, templates)).toContain('mailto:a@b.com%3Fbcc%3Dx@y.com?subject=')
  })
})
