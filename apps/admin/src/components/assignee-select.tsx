import { tr } from '@/i18n/tr'
import { useQuery } from '@tanstack/react-query'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { getAssignableStaff } from '@/lib/staff-api'

const UNASSIGNED = '__unassigned__'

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
    <Select
      value={value || UNASSIGNED}
      disabled={disabled || staff.isLoading}
      onValueChange={(next) => onChange(next === UNASSIGNED ? null : next)}
    >
      <SelectTrigger size='sm' aria-label={label} className='max-w-44'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={UNASSIGNED}>{tr('Unassigned')}</SelectItem>
          {missing && <SelectItem value={value}>{currentName || tr('Current assignee')}</SelectItem>}
          {options.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
