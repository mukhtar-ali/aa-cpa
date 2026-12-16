import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'

/** The search box above a list. Named by its placeholder unless given another label. */
export function SearchInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <div className={cn('relative w-full max-w-xs', className)}>
      <Search className='pointer-events-none absolute start-2.5 top-2.5 size-4 text-muted-foreground' />
      <Input aria-label={props.placeholder} className='ps-8' {...props} />
    </div>
  )
}
