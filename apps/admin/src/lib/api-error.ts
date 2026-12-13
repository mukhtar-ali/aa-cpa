import { trAny } from '@/i18n/tr'
/** Message of a failed admin API call: the server's `message` (a string or a list of strings), else the given fallback. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { message?: string | string[]; error?: unknown } } } | null)?.response?.data
  const message = data?.message
  if (Array.isArray(message)) return message.map(trAny).join(', ')
  // Validation answers list what is wrong under `error`.
  if (Array.isArray(data?.error) && data.error.length) return `${message ? trAny(message) : fallback}: ${data.error.map((item) => trAny(String(item))).join('; ')}`
  return message ? trAny(message) : fallback
}

/** Admin write endpoints answer either the entity itself or `{ [key]: entity }`; this returns the entity in both cases. */
export function unwrapEntity<T>(data: unknown, key: string): T {
  const wrapped = (data as Record<string, unknown> | null | undefined)?.[key]
  return (wrapped ?? data) as T
}

/** List endpoints answer either an array or `{ items }`. */
export function unwrapList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  return ((data as { items?: T[] } | null | undefined)?.items ?? []) as T[]
}
