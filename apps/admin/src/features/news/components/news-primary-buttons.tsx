import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useNewsContext } from './news-provider'

export function NewsPrimaryButtons() {
  const { setOpen } = useNewsContext()
  const access = useAreaAccess('news')
  if (!access.create) return null
  return (
    <div className='flex gap-2'>
      <Button className='gap-1' onClick={() => setOpen('add')}>
        <span>{tr('Add article')}</span> <Plus size={18} />
      </Button>
    </div>
  )
}
