import { tr } from '@/i18n/tr'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type GeneralErrorProps = React.HTMLAttributes<HTMLDivElement> & {
  minimal?: boolean
}

export function GeneralError({
  className,
  minimal = false,
}: GeneralErrorProps) {
  const navigate = useNavigate()
  const { history } = useRouter()
  return (
    <div className={cn('h-svh w-full', className)}>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        {!minimal && (
          <h1 className='text-[7rem] leading-tight font-bold'>500</h1>
        )}
        <span className='font-medium'>{tr('Oops! Something went wrong')}{' '}{`:')`}</span>
        <p className='text-center text-muted-foreground'>
          {tr('We apologize for the inconvenience.')}{' '}<br />{' '}{tr('Please try again later.')}
        </p>
        {!minimal && (
          <div className='mt-6 flex gap-4'>
            <Button variant='outline' onClick={() => history.go(-1)}>
              {tr('Go back')}
            </Button>
            <Button onClick={() => navigate({ to: '/' })}>{tr('Back to home')}</Button>
          </div>
        )}
      </div>
    </div>
  )
}
