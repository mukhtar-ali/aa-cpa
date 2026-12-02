import { beforeEach, describe, expect, it } from 'vitest'
import { snapshot } from '@/hooks/use-unsaved-changes'
import { hasUnsavedChanges, shouldAskBeforeLeaving, useUnsavedStore } from './unsaved-store'

// ADM-14: unsaved work was lost silently on page changes, reloads and dialog closes.
describe('unsaved changes', () => {
  beforeEach(() => useUnsavedStore.getState().clear())

  it('tracks each editor separately and forgets an editor that is clean again', () => {
    const { set } = useUnsavedStore.getState()
    set('a', true)
    set('b', true)
    set('a', false)
    expect(hasUnsavedChanges()).toBe(true)
    set('b', false)
    expect(hasUnsavedChanges()).toBe(false)
  })

  it('asks before leaving the page, not when only the tab in the address changes', () => {
    useUnsavedStore.getState().set('a', true)
    expect(shouldAskBeforeLeaving('/services', '/sectors')).toBe(true)
    expect(shouldAskBeforeLeaving('/careers/', '/careers/')).toBe(false)
  })

  it('never asks when nothing is unsaved', () => {
    expect(shouldAskBeforeLeaving('/services', '/sectors')).toBe(false)
  })

  it('a form is unsaved exactly when its value differs from what was loaded or saved', () => {
    const loaded = snapshot({ title: { ar: 'أ', en: 'A' }, order: 1 })
    expect(snapshot({ title: { ar: 'أ', en: 'A' }, order: 1 })).toBe(loaded)
    expect(snapshot({ title: { ar: 'أ', en: 'B' }, order: 1 })).not.toBe(loaded)
  })
})
