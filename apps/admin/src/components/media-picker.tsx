import type { MediaAssetModel } from '@repo/shared'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useT } from '@/i18n/use-t'
import { useMediaBrowser } from '@/hooks/use-media-browser'
import { MediaGrid } from './media-grid'

/** "Choose from library" in an image field (feature 005, FR-030). */
export function MediaPicker({ onPick, onClose }: { onPick: (asset: MediaAssetModel) => void; onClose: () => void }) {
  const t = useT()
  const browser = useMediaBrowser()
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>{t('media.pickTitle')}</DialogTitle>
          <DialogDescription>{t('media.pickHelp')}</DialogDescription>
        </DialogHeader>
        <MediaGrid browser={browser} actionLabel='media.pick' onSelect={onPick} />
      </DialogContent>
    </Dialog>
  )
}
