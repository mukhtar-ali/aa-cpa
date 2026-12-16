import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

type DetailSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: React.ReactNode
  children: React.ReactNode
}

/** Everything about one row of a list, in a panel from the end side of the screen. */
export function DetailSheet({ open, onOpenChange, title, description, children }: DetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* The sheet's sides are start and end, so the default is already the end side in Arabic too. */}
      <SheetContent className='w-full gap-0 overflow-y-auto sm:max-w-xl'>
        <SheetHeader className='pe-12'>
          <SheetTitle>
            <bdi>{title}</bdi>
          </SheetTitle>
          <SheetDescription className={description ? undefined : 'sr-only'}>{description ?? title}</SheetDescription>
        </SheetHeader>
        <div className='flex flex-col gap-4 px-4 pb-6 text-sm [overflow-wrap:anywhere]'>{children}</div>
      </SheetContent>
    </Sheet>
  )
}
