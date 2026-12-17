import { tr, trAny } from '@/i18n/tr'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { BulkResultModel, LeadStatus } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from '@/components/ui/select'
import { apiErrorMessage } from '@/lib/api-error'
import { bulkUpdateAdminLeads } from '@/lib/leads-api'
import { getAssignableStaff } from '@/lib/staff-api'
import { LEAD_STATUSES } from '../lib/constants'

const KEEP = '__keep__'
const UNASSIGNED = '__unassigned__'

export type BulkOutcome = { updated: number; failed: { id: string; name: string; error: string }[] }

type Props = {
  /** Chosen leads: id to name, so a lead that has since disappeared can still be named. */
  selected: Map<string, string>
  onClear: () => void
  onDone: (outcome: BulkOutcome) => void
}

/** Changes the status or assignee of every chosen lead at once (feature 005, FR-024). */
export function BulkBar({ selected, onClear, onDone }: Props) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState(KEEP)
  const [assignee, setAssignee] = useState(KEEP)
  const [confirming, setConfirming] = useState(false)
  const staff = useQuery({ queryKey: ['assignable-staff', 'leads'], queryFn: () => getAssignableStaff('leads'), staleTime: 60_000 })
  const count = selected.size
  const changes = [
    status !== KEEP && tr('status "{status}"', { status: trAny(status) }),
    assignee === UNASSIGNED ? tr('no assignee') : assignee !== KEEP && tr('assignee {name}', { name: staff.data?.find((s) => s.id === assignee)?.name ?? '' }),
  ].filter(Boolean)

  const apply = useMutation({
    mutationFn: () =>
      bulkUpdateAdminLeads({
        ids: [...selected.keys()],
        ...(status !== KEEP ? { status: status as LeadStatus } : {}),
        ...(assignee !== KEEP ? { assignedToId: assignee === UNASSIGNED ? null : assignee } : {}),
      }),
    onSuccess: ({ results }: BulkResultModel) => {
      const failed = results.filter((r) => !r.ok).map((r) => ({ id: r.id, name: selected.get(r.id) ?? r.id, error: r.error ?? tr('Failed') }))
      for (const key of ['admin-leads', 'admin-lead', 'admin-lead-activity', 'dashboard']) void queryClient.invalidateQueries({ queryKey: [key] })
      onDone({ updated: results.length - failed.length, failed })
    },
    onError: (err: unknown) => {
      setConfirming(false)
      toast.error(apiErrorMessage(err, tr('Could not change the inquiries')))
    },
  })

  return (
    <div className='flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-3 text-sm' data-testid='lead-bulk-bar'>
      <span className='font-medium' role='status'>
        {tr('{count} selected', { count })}
      </span>
      <Select value={status} onValueChange={setStatus}>
        <SelectTrigger size='sm' aria-label={tr('New status')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={KEEP}>{tr('Keep status')}</SelectItem>
            {LEAD_STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {trAny(value)}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Select value={assignee} onValueChange={setAssignee}>
        <SelectTrigger size='sm' aria-label={tr('New assignee')} className='max-w-44'>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value={KEEP}>{tr('Keep assignee')}</SelectItem>
            <SelectItem value={UNASSIGNED}>{tr('Unassigned')}</SelectItem>
            {(staff.data ?? []).map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Button size='sm' disabled={changes.length === 0 || count > 200} onClick={() => setConfirming(true)}>
        {tr('Apply')}
      </Button>
      <Button size='sm' variant='ghost' onClick={onClear}>
        {tr('Clear selection')}
      </Button>
      {count > 200 && <span className='text-destructive'>{tr('Choose at most 200 at a time.')}</span>}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={count === 1 ? tr('Change 1 inquiry?') : tr('Change {count} inquiries?', { count })}
        desc={tr('They will get {value}.', { value: changes.join(' and ') })}
        confirmText={tr('Change')}
        isLoading={apply.isPending}
        handleConfirm={() => apply.mutate()}
      />
    </div>
  )
}
