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

  const setUrl = (url: string) => {
    if (!url) return onChange(null)
    onChange({ ...current, url })
  }

  return (
    <fieldset className='space-y-3 rounded-md border p-3' data-testid={`image-${name}`}>
      <legend className='px-1 text-sm font-semibold'>{label}</legend>
      <ImageUploadField
        value={current.url}
        measure={measure}
        onChange={(url, size = DEFAULT_SIZE) => {
          if (!url) return onChange(null)
          // A different picture: the old description and licence were about the old one.
          onChange(url === current.url ? { ...current, ...size } : withNewPicture(url, size))
        }}
      />
      <div className='space-y-1'>
        <Label htmlFor={`${name}-url`} className='text-xs'>
          Image address (filled in by the upload)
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
            {error}
          </p>
        )}
      </div>
      {current.url && (
        <>
          <BilingualField
            label={`${label} description (alt text)`}
            namePrefix={`${name}-alt`}
            value={current.alt}
            onChange={(alt) => onChange({ ...current, alt })}
          />
          <div className='space-y-1'>
            <Label htmlFor={`${name}-license`} className='text-xs'>
              Licence / source
            </Label>
            <Input
              id={`${name}-license`}
              value={current.license?.source ?? ''}
              placeholder='e.g. client photo, Getty Images'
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
