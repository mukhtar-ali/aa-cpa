import { useState } from 'react'
import type { MediaAssetModel } from '@repo/shared'
import { PageShell } from '@/components/layout/page-shell'
import { MediaGrid } from '@/components/media-grid'
import { useMediaBrowser } from '@/hooks/use-media-browser'
import { useT } from '@/i18n/use-t'
import { MediaDetail } from './components/media-detail'

/** The media library (feature 005, Story 8). */
export function MediaLibrary() {
  const t = useT()
  const browser = useMediaBrowser()
  const [opened, setOpened] = useState<MediaAssetModel | null>(null)
  // The list's copy shows what a save brought back. An image that drops out of the results keeps its dialog.
  const selected = opened && (browser.items.find((asset) => asset.id === opened.id) ?? opened)

  return (
    <PageShell title={t('media.title')} description={t('media.description')}>
      <MediaGrid browser={browser} actionLabel='media.open' onSelect={setOpened} />
      {selected && <MediaDetail key={selected.id} asset={selected} onClose={() => setOpened(null)} />}
    </PageShell>
  )
}
