/**
 * QA round 2, blocker 4: settings hooks used to replace ANY load failure with default values, so a network error
 * showed placeholders and Save then wrote them over the real settings. Only "not saved yet" (404) may fall back to
 * defaults; every other failure must reach the screen as an error.
 */
export function isNotFound(error: unknown): boolean {
  return (error as { response?: { status?: number } } | null)?.response?.status === 404
}

export async function loadOrDefaultIfMissing<T>(load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load()
  } catch (error) {
    if (isNotFound(error)) return fallback()
    throw error
  }
}
