import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'

let active = 0
const listeners = new Set<() => void>()
const change = (by: number) => {
  active += by
  listeners.forEach((listener) => listener())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** True while any file is uploading: saving or rearranging a form then would lose or misplace the result. */
export const useUploading = () => useSyncExternalStore(subscribe, () => active > 0)

/** Applies a result with the newest handler, and not at all once the field is gone. */
export function latestWhileMounted<T>(onDone: () => (result: T) => void, mounted: () => boolean) {
  return async (work: () => Promise<T>) => {
    change(1)
    try {
      const result = await work()
      if (mounted()) onDone()(result)
    } finally {
      change(-1)
    }
  }
}

/**
 * Runs an upload for a form field. A form keeps changing while the file travels, so the result goes to the handler of the
 * latest render (text typed meanwhile is kept), and a closed form is not reopened by it.
 */
export function useUpload<T>(onDone: (result: T) => void) {
  const latest = useRef(onDone)
  const mounted = useRef(true)
  useEffect(() => {
    latest.current = onDone
  })
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return useCallback(
    (work: () => Promise<T>) =>
      latestWhileMounted<T>(
        () => latest.current,
        () => mounted.current,
      )(work),
    [],
  )
}
