import { tr, trAny } from '@/i18n/tr'
import { useState } from 'react'
import { Images } from 'lucide-react'
import type { MediaAssetModel } from '@repo/shared'
import { MediaPicker } from '@/components/media-picker'
import { useT } from '@/i18n/use-t'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ImageUploadField } from '@/components/upload/image-upload-field'
import { BilingualField, type MultiLangValue } from '../BilingualField'

export interface ImageValue {
  url: string
  width?: number
  height?: number
  alt: MultiLangValue
  license?: { source: string; reference?: string; expiresAt?: string }
}

const DEFAULT_SIZE = { width: 1200, height: 800 }

/** The uploaded picture's real size, so the public page reserves the right space. */
function measure(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () =>
      resolve(
        image.naturalWidth && image.naturalHeight
          ? { width: image.naturalWidth, height: image.naturalHeight }
          : DEFAULT_SIZE,
      )
    image.onerror = () => resolve(DEFAULT_SIZE)
    image.src = url
  })
}

const withNewPicture = (url: string, size: { width: number; height: number }): ImageValue => ({ ...size, url, alt: { ar: '', en: '' } })

/** Upload or paste an image, with its alt text and licence source. Clearing the picture removes the image. */
export function ImageInput({
  label,
  name,
  value,
  onChange,
  error,
}: {
  label: string
  name: string
  value?: ImageValue | null
  onChange: (next: ImageValue | null) => void
  error?: string
}) {
  const current: ImageValue = { ...DEFAULT_SIZE, ...value, url: value?.url ?? '', alt: value?.alt ?? { ar: '', en: '' } }

  const t = useT()
  const [picking, setPicking] = useState(false)

  /** A picture from the library brings its size and both descriptions (FR-030). */
  const pick = async (asset: MediaAssetModel) => {
    setPicking(false)
    const size = asset.width && asset.height ? { width: asset.width, height: asset.height } : await measure(asset.url)
    onChange({ ...size, url: asset.url, alt: { ar: asset.altAr, en: asset.altEn } })
  }

  const setUrl = (url: string) => {
    if (!url) return onChange(null)
    onChange({ ...current, url })
  }

  return (
    <fieldset className='flex flex-col gap-3 rounded-md border p-3' data-testid={`image-${name}`}>
      <legend className='px-1 text-sm font-semibold mb-3'>{label}</legend>
      <ImageUploadField
        value={current.url}
        measure={measure}
        onChange={(url, size = DEFAULT_SIZE) => {
          if (!url) return onChange(null)
          // A different picture: the old description and licence were about the old one.
          onChange(url === current.url ? { ...current, ...size } : withNewPicture(url, size))
        }}
      />
      <Button className='self-start' type='button' variant='outline' size='sm' data-testid={`${name}-library`} onClick={() => setPicking(true)}>
        <Images className='size-4' /> {t('media.choose')}
      </Button>
      {picking && <MediaPicker onPick={(asset) => void pick(asset)} onClose={() => setPicking(false)} />}
      <div className='flex flex-col gap-1'>
        <Label htmlFor={`${name}-url`} className='text-xs'>
          {tr('Image address (filled in by the upload)')}
        </Label>
        <Input
          id={`${name}-url`}
          data-testid={`${name}-url`}
          dir='ltr'
          value={current.url}
          onChange={(e) => setUrl(e.target.value)}
        />
        {error && (
          <p className='text-xs text-destructive' role='alert'>
            {trAny(error)}
          </p>
        )}
      </div>
      {current.url && (
        <>
          <BilingualField
            label={tr('{label} description (alt text)', { label })}
            namePrefix={`${name}-alt`}
            value={current.alt}
            onChange={(alt) => onChange({ ...current, alt })}
          />
          <div className='flex flex-col gap-1'>
            <Label htmlFor={`${name}-license`} className='text-xs'>
              {tr('Licence / source')}
            </Label>
            <Input
              id={`${name}-license`}
              value={current.license?.source ?? ''}
              placeholder={tr('e.g. client photo, Getty Images')}
              onChange={(e) => {
                const source = e.target.value
                onChange({ ...current, license: source ? { ...current.license, source } : undefined })
              }}
            />
          </div>
        </>
      )}
    </fieldset>
  )
}
