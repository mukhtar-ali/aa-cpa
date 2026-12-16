import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { MediaAssetModel } from '@repo/shared'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAreaAccess } from '@/hooks/use-area-access'
import { formatDateTime, formatNumber } from '@/i18n/format'
import { useLanguage } from '@/i18n/language-context'
import { useT, type TranslationKey } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { deleteMedia, updateMediaAlt } from '@/lib/media-api'

/** One picture: its facts, its description, where it is used, and deleting it when nothing does. */
export function MediaDetail({ asset, onClose }: { asset: MediaAssetModel; onClose: () => void }) {
  const t = useT()
  const language = useLanguage()
  const access = useAreaAccess('media')
  const queryClient = useQueryClient()
  const [altAr, setAltAr] = useState(asset.altAr)
  const [altEn, setAltEn] = useState(asset.altEn)
  const [confirming, setConfirming] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['media'] })

  const save = useMutation({
    mutationFn: () => updateMediaAlt(asset.id, { altAr: altAr.trim(), altEn: altEn.trim() }),
    onSuccess: ({ updated, keptOverride }) => {
      void refresh()
      toast.success(t('media.saved', { updated, kept: keptOverride }))
    },
    onError: (err: unknown) => toast.error(apiErrorMessage(err, t('media.saveFailed'))),
  })
  const remove = useMutation({
    mutationFn: () => deleteMedia(asset.id),
    onSuccess: () => {
      toast.success(t('media.deleted'))
      onClose()
      void refresh()
    },
    onError: (err: unknown) => {
      setConfirming(false)
      // It may have been put to use since the list was read.
      void refresh()
      toast.error(apiErrorMessage(err, t('media.deleteFailed')))
    },
  })

  const date = formatDateTime(asset.createdAt, language)
  const facts = [
    asset.width && asset.height ? t('media.dimensions', { width: asset.width, height: asset.height }) : null,
    t('media.size', { kb: formatNumber(Math.max(1, Math.round(asset.sizeBytes / 1024)), language) }),
    asset.uploadedByName ? t('media.uploadedBy', { date, name: asset.uploadedByName }) : t('media.uploaded', { date }),
  ].filter(Boolean)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className='max-h-[85vh] overflow-y-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle className='[overflow-wrap:anywhere]' dir='ltr'>
            {asset.fileName}
          </DialogTitle>
          <DialogDescription>{facts.join(' · ')}</DialogDescription>
        </DialogHeader>
        <img src={asset.url} alt={language === 'ar' ? asset.altAr : asset.altEn} className='max-h-64 w-full rounded-md bg-muted object-contain' />

        <form
          className='flex flex-col gap-3'
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <div className='flex flex-col gap-1'>
            <Label htmlFor='media-alt-ar'>{t('media.altAr')}</Label>
            <Input id='media-alt-ar' dir='rtl' lang='ar' maxLength={255} readOnly={!access.update} value={altAr} onChange={(e) => setAltAr(e.target.value)} />
          </div>
          <div className='flex flex-col gap-1'>
            <Label htmlFor='media-alt-en'>{t('media.altEn')}</Label>
            <Input id='media-alt-en' dir='ltr' lang='en' maxLength={255} readOnly={!access.update} value={altEn} onChange={(e) => setAltEn(e.target.value)} />
          </div>
          {access.update && (
            <>
              <p className='text-xs text-muted-foreground'>{t('media.altHelp')}</p>
              <Button className='self-start' type='submit' size='sm' disabled={save.isPending}>
                {save.isPending ? t('media.saving') : t('media.save')}
              </Button>
            </>
          )}
        </form>

        <section className='flex flex-col gap-2 text-sm'>
          <h3 className='font-semibold'>{t('media.whereUsed')}</h3>
          {asset.usages.length === 0 ? (
            <p className='text-muted-foreground'>{t('media.notUsed')}</p>
          ) : (
            <ul className='flex flex-col gap-1'>
              {asset.usages.map((use) => (
                <li key={`${use.entityType}-${use.entityId}-${use.fieldPath}`}>
                  {t(`media.types.${use.entityType}` as TranslationKey)}: <bdi>{use.label}</bdi>{' '}
                  <bdi className='text-muted-foreground' dir='ltr'>
                    ({use.fieldPath})
                  </bdi>
                  {use.altOverridden && <span className='text-muted-foreground'> · {t('media.ownText')}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        {access.delete &&
          (asset.usages.length ? (
            <p className='text-sm text-muted-foreground'>{t('media.inUse')}</p>
          ) : (
            <Button variant='destructive' size='sm' className='justify-self-start' onClick={() => setConfirming(true)}>
              <Trash2 className='size-4' /> {t('media.delete')}
            </Button>
          ))}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={t('media.confirmTitle')}
          desc={t('media.confirmBody')}
          cancelBtnText={t('common.cancel')}
          confirmText={t('media.delete')}
          destructive
          isLoading={remove.isPending}
          handleConfirm={() => remove.mutate()}
        />
      </DialogContent>
    </Dialog>
  )
}
