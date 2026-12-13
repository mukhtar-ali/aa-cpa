import { tr } from '@/i18n/tr'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function ForbiddenError() {
  const navigate = useNavigate()
  const { history } = useRouter()
  return (
    <div className='h-svh'>
      <div className='m-auto flex h-full w-full flex-col items-center justify-center gap-2'>
        <h1 className='text-[7rem] leading-tight font-bold'>403</h1>
        <span className='font-medium'>{tr('Access forbidden')}</span>
        <p className='text-center text-muted-foreground'>
          {tr('You don\'t have necessary permission')}{' '}<br />
          {tr('to view this resource.')}
        </p>
        <div className='mt-6 flex gap-4'>
          <Button variant='outline' onClick={() => history.go(-1)}>
            {tr('Go back')}
          </Button>
          <Button onClick={() => navigate({ to: '/' })}>{tr('Back to home')}</Button>
        </div>
      </div>
    </div>
  )
}
