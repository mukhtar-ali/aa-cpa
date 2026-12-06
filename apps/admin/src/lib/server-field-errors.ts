/**
 * Puts the API's field errors (`errors: [{ field, message }]`) on the matching form fields, so "this address is already
 * used" is shown next to the slug and not only in a toast (ADM-39). Returns how many were placed; fields the form does
 * not have are skipped, and the toast the request already showed still covers them.
 */
type SetError = (name: never, error: { type: string; message: string }) => void

export function applyServerFieldErrors(err: unknown, setError: SetError, hasField?: (name: string) => boolean): number {
  const list = (err as { response?: { data?: { errors?: unknown } } } | null)?.response?.data?.errors
  if (!Array.isArray(list)) return 0
  let placed = 0
  for (const item of list) {
    const field = (item as { field?: unknown }).field
    const message = (item as { message?: unknown }).message
    if (typeof field !== 'string' || field === '' || typeof message !== 'string') continue
    if (hasField && !hasField(field)) continue
    setError(field as never, { type: 'server', message })
    placed++
  }
  return placed
}
