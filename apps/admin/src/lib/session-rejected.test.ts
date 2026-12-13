import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { isSessionRejected } from './session-rejected'

const answer = (status: number) =>
  new AxiosError('failed', undefined, undefined, undefined, { status } as AxiosResponse)

describe('isSessionRejected', () => {
  it('is true only when the API refuses the sign-in', () => {
    expect(isSessionRejected(answer(401))).toBe(true)
    for (const status of [403, 429, 500, 503]) expect(isSessionRejected(answer(status))).toBe(false)
    expect(isSessionRejected(new AxiosError('Network Error'))).toBe(false)
    expect(isSessionRejected(new Error('other'))).toBe(false)
  })
})
