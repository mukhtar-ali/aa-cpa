import { tr } from '@/i18n/tr'
import { toast } from 'sonner'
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
