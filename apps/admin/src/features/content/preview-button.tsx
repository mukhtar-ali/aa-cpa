import { tr } from '@/i18n/tr'
import { Eye } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { apiErrorMessage } from '@/lib/api-error'
import { issuePreviewToken } from '@/lib/services-api'

/** Opens the public page, drafts included, in a new tab. */
export function PreviewButton({ kind, slug }: { kind: 'service' | 'sector' | 'article' | 'job'; slug: string }) {
  const open = async () => {
    // Opened during the click so the browser does not block it while the address is fetched.
    const tab = window.open('', '_blank')
    try {
      const { url } = await issuePreviewToken(kind, slug)
      if (tab) {
        tab.opener = null
        tab.location.href = url
      } else {
        window.location.assign(url)
      }
    } catch (err) {
      tab?.close()
      toast.error(apiErrorMessage(err, tr('Could not open the preview')))
    }
  }
  return (
    <Button type='button' variant='outline' size='sm' aria-label={tr('Preview {slug}', { slug })} onClick={() => void open()}>
      <Eye className='h-4 w-4' />
    </Button>
  )
}
