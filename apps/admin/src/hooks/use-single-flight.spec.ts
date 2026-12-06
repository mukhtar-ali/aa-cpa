import { describe, expect, it, vi } from 'vitest'
import { runOnce } from './use-single-flight'

// ADM-30: a double-click saved twice (permissions), added the note twice (enquiries) and sent two article updates.
describe('runOnce', () => {
  it('ignores calls made while the first is still running', async () => {
    let finish!: () => void
    const work = vi.fn(() => new Promise<string>((resolve) => { finish = () => resolve('saved') }))
    const flag = { current: false }
    const first = runOnce(flag, work)
    const second = runOnce(flag, work)
    const third = runOnce(flag, work)
    finish()
    expect(await first).toBe('saved')
    expect(await second).toBeUndefined()
    expect(await third).toBeUndefined()
    expect(work).toHaveBeenCalledTimes(1)
  })

  it('runs again once the first has finished', async () => {
    const work = vi.fn(async () => 'ok')
    const flag = { current: false }
    await runOnce(flag, work)
    await runOnce(flag, work)
    expect(work).toHaveBeenCalledTimes(2)
  })

  it('runs again after a failure, and passes the failure on', async () => {
    const flag = { current: false }
    await expect(runOnce(flag, async () => { throw new Error('nope') })).rejects.toThrow('nope')
    expect(flag.current).toBe(false)
    await expect(runOnce(flag, async () => 'fine')).resolves.toBe('fine')
  })
})
