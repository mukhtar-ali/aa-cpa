/**
 * When the session can no longer be renewed, the request that found out waits here while a sign-in dialog is shown on
 * top of the page. Signing in again retries the request; the page, and whatever was typed on it, never goes away
 * (ADM-31). Every request that fails meanwhile joins the same wait.
 */
type Listener = () => void

let pending: Promise<string | null> | null = null
let settle: ((token: string | null) => void) | null = null
const listeners = new Set<Listener>()

function notify() {
  listeners.forEach((l) => l())
}

export const sessionGate = {
  /** Opens the dialog (if it is not open) and resolves with the new access token, or null if the user gave up. */
  request(): Promise<string | null> {
    if (!pending) {
      pending = new Promise<string | null>((resolve) => {
        settle = resolve
      })
      notify()
    }
    return pending
  },
  complete(token: string) {
    finish(token)
  },
  cancel() {
    finish(null)
  },
  isOpen(): boolean {
    return pending !== null
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}

function finish(token: string | null) {
  const done = settle
  pending = null
  settle = null
  done?.(token)
  notify()
}
