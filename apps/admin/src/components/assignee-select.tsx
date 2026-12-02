import { useQuery } from '@tanstack/react-query'
import { getAssignableStaff } from '@/lib/staff-api'

type Props = {
  area: 'leads' | 'applications'
  value: string | null | undefined
  /** Shown when the current assignee is not in the list (e.g. lost access). */
  currentName?: string
  disabled?: boolean
  label: string
  onChange: (assignedToId: string | null) => void
}

/** Who handles an enquiry or application (FR-041). Lists only active staff who can see the item. */
export function AssigneeSelect({ area, value, currentName, disabled, label, onChange }: Props) {
  const staff = useQuery({ queryKey: ['assignable-staff', area], queryFn: () => getAssignableStaff(area), staleTime: 60_000 })
  const options = staff.data ?? []
  const missing = value && !options.some((s) => s.id === value)
  return (
    <select
      aria-label={label}
      className='max-w-44 rounded-md border bg-background px-2 py-1 text-sm'
      value={value ?? ''}
      disabled={disabled || staff.isLoading}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value=''>Unassigned</option>
      {missing && <option value={value}>{currentName || 'Current assignee'}</option>}
      {options.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  )
}
