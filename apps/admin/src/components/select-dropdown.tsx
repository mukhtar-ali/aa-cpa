import { tr } from '@/i18n/tr'
import { Loader } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FormControl } from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'

type SelectDropdownProps = {
  onValueChange?: (value: string) => void
  defaultValue: string | undefined
  placeholder?: string
  isPending?: boolean
  items: { label: string; value: string }[] | undefined
  disabled?: boolean
  className?: string
  isControlled?: boolean
}

export function SelectDropdown({
  defaultValue,
  onValueChange,
  isPending,
  items,
  placeholder,
  disabled,
  className = '',
  isControlled = false,
}: SelectDropdownProps) {
  const defaultState = isControlled
    ? { value: defaultValue, onValueChange }
    : { defaultValue, onValueChange }
  return (
    <Select {...defaultState}>
      <FormControl>
        <SelectTrigger disabled={disabled} className={cn(className)} aria-label={placeholder ?? tr('Select')}>
          <SelectValue placeholder={placeholder ?? tr('Select')} />
        </SelectTrigger>
      </FormControl>
      <SelectContent>
        <SelectGroup>
          {isPending ? (
            <SelectItem disabled value='loading' className='h-14'>
              <div className='flex items-center justify-center gap-2'>
                <Loader className='size-5 animate-spin' />
                {'  '}
                {tr('Loading...')}
              </div>
            </SelectItem>
          ) : (
            items?.map(({ label, value }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))
          )}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
