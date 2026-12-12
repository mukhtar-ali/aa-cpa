import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { canMoveApplicationStatus, type BulkApplicationUpdateModel, type BulkResultModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiErrorMessage } from '@/lib/api-error'
import { bulkUpdateAdminApplications } from '@/lib/careers-api'
import { APPLICATION_STATUS_OPTIONS, applicationStatusLabel } from './application-status'

type Status = BulkApplicationUpdateModel['status']

export type BulkOutcome = { updated: number; failed: { id: string; name: string; error: string }[] }

type Props = {
  /** Chosen applications: id to name and current status. */
  selected: Map<string, { name: string; status: string }>
  onClear: () => void
  onDone: (outcome: BulkOutcome) => void
}

/** Gives every chosen application the same status (feature 005, FR-029). */
export function ApplicationsBulkBar({ selected, onClear, onDone }: Props) {
  const queryClient = useQueryClient()
  const [other, setOther] = useState('')
  const [target, setTarget] = useState<Status | null>(null)
  const count = selected.size
  // The same one-step rules as a single change: say beforehand how many will stay as they are.
  const blocked = target ? [...selected.values()].filter((a) => !canMoveApplicationStatus(a.status, target)).length : 0

  const apply = useMutation({
    mutationFn: (status: Status) => bulkUpdateAdminApplications({ ids: [...selected.keys()], status }),
    onSuccess: ({ results }: BulkResultModel) => {
      const failed = results
        .filter((r) => !r.ok)
        .map((r) => ({ id: r.id, name: selected.get(r.id)?.name ?? r.id, error: r.error ?? 'Failed' }))
      for (const key of ['job-applications', 'job-application', 'dashboard']) void queryClient.invalidateQueries({ queryKey: [key] })
      onDone({ updated: results.length - failed.length, failed })
    },
    onError: (err: unknown) => {
      setTarget(null)
      toast.error(apiErrorMessage(err, 'Could not change the applications'))
    },
  })

  const description = target
    ? [
        `They will be set to ${applicationStatusLabel(target)}.`,
        blocked > 0 && `${blocked} of them cannot move there from their current status and will stay as they are.`,
        target === 'rejected' && 'A rejected application cannot be moved again.',
      ]
        .filter(Boolean)
        .join(' ')
    : ''

  return (
    <div className='flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-sm' data-testid='application-bulk-bar'>
      <span className='font-medium' role='status'>
        {count} selected
      </span>
      <Button size='sm' disabled={count > 200} onClick={() => setTarget('shortlisted')}>
        Shortlist
      </Button>
      <Button size='sm' variant='destructive' disabled={count > 200} onClick={() => setTarget('rejected')}>
        Reject
      </Button>
      <Select value={other} onValueChange={setOther}>
        <SelectTrigger size='sm' aria-label='Another status'>
          <SelectValue placeholder='Another status' />
        </SelectTrigger>
        <SelectContent>
          {APPLICATION_STATUS_OPTIONS.map((s) => (
            <SelectItem key={s.value} value={s.value}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button size='sm' variant='outline' disabled={!other || count > 200} onClick={() => setTarget(other as Status)}>
        Apply
      </Button>
      <Button size='sm' variant='ghost' onClick={onClear}>
        Clear selection
      </Button>
      {count > 200 && <span className='text-destructive'>Choose at most 200 at a time.</span>}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(open) => !open && setTarget(null)}
        title={count === 1 ? 'Change 1 application?' : `Change ${count} applications?`}
        desc={description}
        confirmText='Change'
        destructive={target === 'rejected'}
        isLoading={apply.isPending}
        handleConfirm={() => target && apply.mutate(target)}
      />
    </div>
  )
}
