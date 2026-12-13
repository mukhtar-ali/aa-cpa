import { tr } from '@/i18n/tr'
import { Button } from '@/components/ui/button'

export function MaintenanceError() {
  return (
    <div className='h-svh'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        <h1 className='text-[7rem] leading-tight font-bold'>503</h1>
        <span className='font-medium'>{tr('Website is under maintenance!')}</span>
        <p className='text-center text-muted-foreground'>
          {tr('The site is not available at the moment.')}{' '}<br />
          {tr('We\'ll be back online shortly.')}
        </p>
        <div className='mt-6 flex gap-4'>
          <Button variant='outline'>{tr('Learn more')}</Button>
        </div>
      </div>
    </div>
  )
}
