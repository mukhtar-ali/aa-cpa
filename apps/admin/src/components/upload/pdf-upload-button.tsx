import { tr } from '@/i18n/tr'
import { useRef, useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useUpload } from './upload-tracker'
import { apiErrorMessage } from '@/lib/api-error'
import { uploadPdf } from '@/lib/upload-api'

/** Uploads a PDF and hands back its address, which fills the link box above it. */
export function PdfUploadButton({ onUploaded, name }: { onUploaded: (url: string) => void; name: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const run = useUpload<string>(onUploaded)

  const upload = async (file: File | undefined) => {
    if (!file) return
    if (file.type !== 'application/pdf') return toast.error(tr('Choose a PDF file'))
    setBusy(true)
    try {
      await run(() => uploadPdf(file))
      toast.success(tr('PDF uploaded. Save to publish it.'))
    } catch (err) {
      toast.error(apiErrorMessage(err, tr('Could not upload the PDF')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button className='self-start' type='button' variant='outline' size='sm' disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className='size-4 animate-spin' /> : <Upload className='size-4' />}
        {tr('Upload a PDF')}
      </Button>
      <input
        ref={input}
        type='file'
        accept='application/pdf'
        className='hidden'
        data-testid={`pdf-${name}`}
        onChange={(e) => {
          void upload(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}
