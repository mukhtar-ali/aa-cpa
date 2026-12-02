import { Input } from '@/components/ui/input'

interface Props extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> {
  /** ISO date or date-time as stored. */
  value: string | Date | null | undefined
  onChange: (value: string | null) => void
}

const day = (value: Props['value']) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

/** A date box for a stored date; the stored time of day stays until the date is changed. */
export function PublishDateInput({ value, onChange, ...props }: Props) {
  return <Input type='date' {...props} value={day(value)} onChange={(e) => onChange(e.target.value || null)} />
}
