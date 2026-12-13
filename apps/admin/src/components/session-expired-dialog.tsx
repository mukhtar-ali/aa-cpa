import { tr } from '@/i18n/tr'
import { useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/password-input'
import { reauthenticate, reauthenticateErrorMessage } from '@/lib/reauthenticate'
import { sessionGate } from '@/lib/session-gate'
import { useAuthStore } from '@/stores/auth-store'

/**
 * Shown over the page when the session ends (ADM-31). Signing in again carries on with the save or request that was
 * interrupted, so nothing typed is lost. "Go to the sign-in page" is the old behaviour for anyone who wants it.
 */
export function SessionExpiredDialog() {
  const open = useSyncExternalStore(sessionGate.subscribe, sessionGate.isOpen)
  const email = useAuthStore((s) => s.auth.user?.email ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !password) return
    setBusy(true)
    setError(null)
    try {
      const { token, user } = await reauthenticate(email, password)
      const { auth } = useAuthStore.getState()
      auth.setAccessToken(token)
      auth.setUser(user)
      setPassword('')
      sessionGate.complete(token)
    } catch (err) {
      setError(reauthenticateErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open}>
      <DialogContent
        className='sm:max-w-md'
        showCloseButton={false}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <form onSubmit={submit} className='grid gap-4'>
          <DialogHeader>
            <DialogTitle>{tr('Your session has ended')}</DialogTitle>
            <DialogDescription>
              {tr('Sign in again to carry on. Nothing on this page has been lost, and your last action will be retried.')}
            </DialogDescription>
          </DialogHeader>
          <div className='grid gap-2'>
            <Label htmlFor='session-email'>{tr('Email')}</Label>
            <p id='session-email' className='text-sm font-medium'>{email}</p>
          </div>
          <div className='grid gap-2'>
            <Label htmlFor='session-password'>{tr('Password')}</Label>
            <PasswordInput
              id='session-password'
              autoComplete='current-password'
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'session-error' : undefined}
            />
            {error && (
              <p id='session-error' role='alert' className='text-sm text-destructive'>
                {error}
              </p>
            )}
          </div>
          <DialogFooter className='gap-2 sm:justify-between'>
            <Button type='button' variant='ghost' disabled={busy} onClick={() => sessionGate.cancel()}>
              {tr('Go to the sign-in page')}
            </Button>
            <Button type='submit' disabled={busy || !password}>
              {busy ? tr('Signing in…') : tr('Sign in')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
