import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type RowActionProps = Omit<React.ComponentProps<typeof Button>, 'children'> & {
  /** The accessible name, also shown on hover. */
  label: string
  icon: React.ComponentType<{ className?: string }>
  destructive?: boolean
}

/** One icon button of a table row. */
export function RowAction({ label, icon: Icon, destructive, className, ...props }: RowActionProps) {
  return (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      aria-label={label}
      title={label}
      className={cn(destructive && 'text-destructive hover:text-destructive', className)}
      {...props}
    >
      <Icon className='size-4' />
    </Button>
  )
}
