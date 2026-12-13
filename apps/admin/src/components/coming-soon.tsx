import { tr } from '@/i18n/tr'
import { Telescope } from 'lucide-react'

export function ComingSoon() {
  return (
    <div className='h-svh'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        <Telescope size={72} />
        <h1 className='text-4xl leading-tight font-bold'>{tr('Coming soon!')}</h1>
        <p className='text-center text-muted-foreground'>
          {tr('This page has not been created yet.')}{' '}<br />
          {tr('Stay tuned though!')}
        </p>
      </div>
    </div>
  )
}
