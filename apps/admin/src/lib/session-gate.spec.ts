import { describe, expect, it } from 'vitest'
import { sessionGate } from './session-gate'

describe('sessionGate', () => {
  it('shares one wait between requests and hands every one the new token', async () => {
    const first = sessionGate.request()
    const second = sessionGate.request()
    expect(sessionGate.isOpen()).toBe(true)
    sessionGate.complete('new-token')
    expect(await first).toBe('new-token')
    expect(await second).toBe('new-token')
    expect(sessionGate.isOpen()).toBe(false)
  })

  it('resolves null when the user gives up, and can be opened again afterwards', async () => {
    const wait = sessionGate.request()
    sessionGate.cancel()
    expect(await wait).toBeNull()
    const again = sessionGate.request()
    expect(sessionGate.isOpen()).toBe(true)
    sessionGate.complete('t')
    expect(await again).toBe('t')
  })

  it('knows whether a dialog is there to show', () => {
    expect(sessionGate.hasDialog()).toBe(false)
    const off = sessionGate.subscribe(() => {})
    expect(sessionGate.hasDialog()).toBe(true)
    off()
    expect(sessionGate.hasDialog()).toBe(false)
  })

  it('tells listeners when it opens and closes', () => {
    const seen: boolean[] = []
    const off = sessionGate.subscribe(() => seen.push(sessionGate.isOpen()))
    const wait = sessionGate.request()
    sessionGate.cancel()
    off()
    void wait
    expect(seen).toEqual([true, false])
  })
})
