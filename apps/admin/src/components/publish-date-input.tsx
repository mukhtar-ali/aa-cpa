import { Input } from '@/components/ui/input'
import { riyadhDay, riyadhMidnight } from '@/lib/publication'

interface Props extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> {
  /** ISO date or date-time as stored. */
  value: string | Date | null | undefined
  onChange: (value: string | null) => void
}

/** A date box for a stored date. The day is the Riyadh day, and a picked day is stored as midnight in Riyadh (ADM-27). */
export function PublishDateInput({ value, onChange, ...props }: Props) {
  return (
    <Input
      type='date'
      {...props}
      value={riyadhDay(value)}
      onChange={(e) => onChange(e.target.value ? riyadhMidnight(e.target.value) : null)}
    />
  )
}
