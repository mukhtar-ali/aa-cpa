import { useCallback, useRef } from 'react'

/**
 * Runs `fn` unless a previous call is still running; a call made meanwhile is ignored. A button's `disabled` only
 * takes effect after React renders again, so a quick double-click used to send the request twice (ADM-30).
 */
export async function runOnce<R>(flag: { current: boolean }, fn: () => Promise<R>): Promise<R | undefined> {
  if (flag.current) return undefined
  flag.current = true
  try {
    return await fn()
  } finally {
    flag.current = false
  }
}

export function useSingleFlight<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const running = useRef(false)
  return useCallback((...args: A) => runOnce(running, () => fn(...args)), [fn])
}
