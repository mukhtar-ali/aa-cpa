import { describe, expect, it } from 'vitest'
import { loadOrDefaultIfMissing } from './load-or-default'

// QA round 2, blocker 4: a failed load showed defaults and Save wrote them over the real settings.
describe('loadOrDefaultIfMissing', () => {
  const fallback = () => ({ siteName: 'placeholder' })

  it('returns the stored value', async () => {
    await expect(loadOrDefaultIfMissing(async () => ({ siteName: 'real' }), fallback)).resolves.toEqual({ siteName: 'real' })
  })

  it('uses defaults only when nothing is saved yet (404)', async () => {
    const notFound = Object.assign(new Error('nf'), { response: { status: 404 } })
    await expect(loadOrDefaultIfMissing(() => Promise.reject(notFound), fallback)).resolves.toEqual({ siteName: 'placeholder' })
  })

  it.each([500, 401, 403, undefined])('fails instead of showing defaults on status %s', async (status) => {
    const err = Object.assign(new Error('boom'), status ? { response: { status } } : {})
    await expect(loadOrDefaultIfMissing(() => Promise.reject(err), fallback)).rejects.toBe(err)
  })
})
