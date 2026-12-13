import { tr } from '@/i18n/tr'
import { AlertCircle, RotateCw } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'

/**
 * Shown instead of a settings form whose stored values could not be loaded. There is deliberately no form and no
 * Save button: saving what is on screen would overwrite the real values with placeholders.
 */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Alert variant='destructive' data-testid='load-error'>
      <AlertCircle className='h-4 w-4' />
      <AlertDescription className='flex flex-wrap items-center gap-3'>
        <span>{apiErrorMessage(error, tr('Could not load the saved settings, so they cannot be edited right now.'))}</span>
        <Button type='button' variant='outline' size='sm' onClick={onRetry}>
          <RotateCw className='me-2 h-4 w-4' />
          {tr('Try again')}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
