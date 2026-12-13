import { describe, expect, it, vi } from 'vitest'
import { applyServerFieldErrors } from './server-field-errors'

// ADM-39: a duplicate slug used to show only in a toast.
describe('applyServerFieldErrors', () => {
  const failure = (errors: unknown) => ({ response: { data: { errors } } })

  it('puts each field error on its field', () => {
    const setError = vi.fn()
    const placed = applyServerFieldErrors(
      failure([{ field: 'slug', message: 'The address "x" is already used by another job' }, { field: 'title.en', message: 'Too long' }]),
      setError
    )
    expect(placed).toBe(2)
    expect(setError).toHaveBeenCalledWith('slug', { type: 'server', message: 'The address "x" is already used by another job' })
    expect(setError).toHaveBeenCalledWith('title.en', { type: 'server', message: 'Too long' })
  })

  it('skips fields the form does not have and malformed entries', () => {
    const setError = vi.fn()
    const placed = applyServerFieldErrors(
      failure([{ field: 'departmentId', message: 'x' }, { field: '', message: 'y' }, { message: 'z' }, { field: 'slug' }]),
      setError,
      (name) => name === 'slug'
    )
    expect(placed).toBe(0)
    expect(setError).not.toHaveBeenCalled()
  })

  it('does nothing for errors without a field list', () => {
    const setError = vi.fn()
    expect(applyServerFieldErrors(new Error('network'), setError)).toBe(0)
    expect(applyServerFieldErrors(null, setError)).toBe(0)
    expect(setError).not.toHaveBeenCalled()
  })
})
