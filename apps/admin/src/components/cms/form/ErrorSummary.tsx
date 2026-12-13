import { tr, trAny } from '@/i18n/tr'
import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { describePath, type FieldDef, type FormErrors } from './model'

/** Every problem, named by field: nothing fails silently, even for a field on a hidden language tab. */
export function ErrorSummary({ fields, errors }: { fields: FieldDef[]; errors: FormErrors }) {
  const entries = Object.entries(errors)
  if (entries.length === 0) return null
  return (
    <Alert variant='destructive' data-testid='form-error-summary' role='alert'>
      <AlertCircle className='h-4 w-4' />
      <AlertTitle>{tr('Not saved. Please correct the following:')}</AlertTitle>
      <AlertDescription>
        <ul className='list-disc ps-4'>
          {entries.map(([path, message]) => (
            <li key={path}>
              {path === 'form' ? trAny(message) : `${describePath(fields, path)}: ${trAny(message)}`}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
