import { useEffect, useId } from 'react'
import { useUnsavedStore } from '@/stores/unsaved-store'

/** Reports this editor's unsaved state to the app-wide guard; cleared when the editor closes (ADM-14). */
export function useUnsavedChanges(dirty: boolean) {
  const id = useId()
  const set = useUnsavedStore((state) => state.set)
  useEffect(() => {
    set(id, dirty)
  }, [id, dirty, set])
  useEffect(() => () => set(id, false), [id, set])
}

/** A stable text form of a form value, for "has it changed since it was loaded or saved?". */
export const snapshot = (value: unknown) => JSON.stringify(value ?? null)
