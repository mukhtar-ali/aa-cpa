import { describe, expect, it } from 'vitest'
import { resetPasswordSearchSchema } from './reset-password-search'

describe('reset link search params (ADM-12)', () => {
  it('keeps a code the router parsed as a number', () => {
    expect(resetPasswordSearchSchema.parse({ email: 'a@b.sa', otp: 123456 })).toEqual({ email: 'a@b.sa', otp: '123456' })
  })

  it('keeps a code with a leading zero', () => {
    expect(resetPasswordSearchSchema.parse({ otp: '012345' }).otp).toBe('012345')
  })

  it('an odd value becomes empty instead of throwing', () => {
    expect(resetPasswordSearchSchema.parse({ otp: { x: 1 } }).otp).toBe('')
  })
})
