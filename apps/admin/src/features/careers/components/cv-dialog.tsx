import { tr } from '@/i18n/tr'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { apiErrorMessage } from '@/lib/api-error'
import { getJobApplicationResumeLink } from '@/lib/careers-api'

// Asked for through the API so each download is logged. The tab is opened first (inside the click) so pop-up
// blockers allow it, then pointed at the short-lived link.
export async function downloadResume(id: string) {
  const tab = window.open('about:blank', '_blank')
  try {
    const { url } = await getJobApplicationResumeLink(id)
    if (tab) {
      tab.opener = null
      tab.location.href = url
    } else {
      window.location.assign(url)
    }
  } catch {
    tab?.close()
    toast.error(tr('Could not download the CV. Please try again.'))
  }
}

/** A PDF CV shown inside the admin through the short-lived private link; each opening is logged (FR-028). */
export function CvDialog({ applicationId, name, onClose }: { applicationId: string; name: string; onClose: () => void }) {
  const link = useQuery({
    queryKey: ['cv-view', applicationId],
    queryFn: () => getJobApplicationResumeLink(applicationId, 'inline'),
    // One link per opening: never refetched behind the reader's back, never reused after closing.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const [expiredUrl, setExpiredUrl] = useState<string | null>(null)
  const url = link.data?.url
  const lifetime = link.data?.expiresIn
  useEffect(() => {
    if (!url || !lifetime) return
    const timer = setTimeout(() => setExpiredUrl(url), lifetime * 1000)
    return () => clearTimeout(timer)
  }, [url, lifetime])
  // While a new link is on its way the old, expired one is still the data.
  const expired = !!url && expiredUrl === url

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>
            {tr('CV of')}{' '}<bdi>{name}</bdi>
          </DialogTitle>
          <DialogDescription>{tr('Opening this is recorded in the Audit Log.')}</DialogDescription>
        </DialogHeader>
        {link.isLoading && <p className='text-sm'>{tr('Loading…')}</p>}
        {link.error && <p className='text-sm text-destructive'>{apiErrorMessage(link.error, tr('Could not open the CV'))}</p>}
        {expired ? (
          <div className='flex flex-col gap-2 text-sm'>
            <p>{tr('The link to this CV has expired.')}</p>
            <Button className='self-start' size='sm' disabled={link.isFetching} onClick={() => void link.refetch()}>
              {tr('Open again')}
            </Button>
          </div>
        ) : (
          url && <iframe title={tr('CV of {name}', { name })} src={url} className='h-[70vh] w-full rounded-md border' />
        )}
        <Button variant='outline' className='justify-self-start' onClick={() => void downloadResume(applicationId)}>
          <Download className='size-4' />{' '}{tr('Download')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
