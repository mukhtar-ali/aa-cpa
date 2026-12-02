import { describe, expect, it, vi } from 'vitest'
import { latestWhileMounted } from './upload-tracker'

describe('an upload for a form field', () => {
  it('hands the result to the handler that is current when the upload ends', async () => {
    const first = vi.fn()
    const later = vi.fn()
    let handler = first
    const run = latestWhileMounted<string>(() => handler, () => true)
    await run(async () => {
      handler = later // the form rendered again while the file was travelling
      return '/uploads/a.png'
    })
    expect(first).not.toHaveBeenCalled()
    expect(later).toHaveBeenCalledWith('/uploads/a.png')
  })

  it('drops the result when the field has been closed', async () => {
    const handler = vi.fn()
    let mounted = true
    await latestWhileMounted<string>(() => handler, () => mounted)(async () => {
      mounted = false
      return '/uploads/a.png'
    })
    expect(handler).not.toHaveBeenCalled()
  })
})
