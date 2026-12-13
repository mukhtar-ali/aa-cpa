import { create } from 'zustand'

/**
 * Which open editors hold changes that are not saved yet (ADM-14). Each editor reports itself with
 * useUnsavedChanges; the app-wide UnsavedChangesGuard asks before a page change, reload or tab close loses them.
 */
type UnsavedStore = {
  dirty: Record<string, true>
  set: (id: string, dirty: boolean) => void
  clear: () => void
}

export const useUnsavedStore = create<UnsavedStore>((set) => ({
  dirty: {},
  set: (id, isDirty) =>
    set((state) => {
      if (isDirty === Boolean(state.dirty[id])) return state
      const next = { ...state.dirty }
      if (isDirty) next[id] = true
      else delete next[id]
      return { dirty: next }
    }),
  clear: () => set({ dirty: {} }),
}))

export const hasUnsavedChanges = () => Object.keys(useUnsavedStore.getState().dirty).length > 0

/** Ask before leaving only when something is unsaved and the page itself changes (not just its ?tab=). */
export const shouldAskBeforeLeaving = (currentPath: string, nextPath: string) => hasUnsavedChanges() && currentPath !== nextPath
