import { useState } from 'react'
import { Eye, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/use-t'

export type PreviewLanguage = 'ar' | 'en'

/** "Preview: Arabic / English" for a section whose public page can show unsaved edits (feature 005, Story 3). */
export function SectionPreviewControls({ onPreview, disabled }: { onPreview: (lang: PreviewLanguage) => Promise<void>; disabled?: boolean }) {
  const t = useT()
  const [busy, setBusy] = useState<PreviewLanguage | null>(null)
  const run = async (lang: PreviewLanguage) => {
    setBusy(lang)
    try {
      await onPreview(lang)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className='space-y-1.5'>
      <div role='group' aria-label={t('preview.label')} className='flex flex-wrap items-center gap-2'>
        <span className='text-sm font-medium'>{t('preview.label')}</span>
        {(['ar', 'en'] as const).map((lang) => (
          <Button
            key={lang}
            type='button'
            variant='outline'
            size='sm'
            data-testid={`section-preview-${lang}`}
            disabled={disabled || busy !== null}
            onClick={() => void run(lang)}
          >
            {busy === lang ? <Loader2 className='me-2 h-4 w-4 animate-spin' /> : <Eye className='me-2 h-4 w-4' />}
            {t(lang === 'ar' ? 'preview.arabic' : 'preview.english')}
          </Button>
        ))}
      </div>
      <p className='text-xs text-muted-foreground'>{t('preview.note')}</p>
    </div>
  )
}
