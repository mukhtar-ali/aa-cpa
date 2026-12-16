import { tr } from '@/i18n/tr'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BilingualField, type MultiLangValue } from './BilingualField'

export interface ImageFieldValue {
  url: string
  width?: number
  height?: number
  alt: MultiLangValue
  license?: {
    source: string
    reference?: string
    expiresAt?: string
  }
}

export interface ImageFieldProps {
  label: string
  value?: ImageFieldValue | null
  onChange: (next: ImageFieldValue | null) => void
  namePrefix?: string
}

export function ImageField({
  label,
  value,
  onChange,
  namePrefix = 'image-field',
}: ImageFieldProps) {
  const current: ImageFieldValue = {
    url: value?.url ?? '',
    width: value?.width ?? 1200,
    height: value?.height ?? 800,
    alt: {
      ar: value?.alt?.ar ?? '',
      en: value?.alt?.en ?? '',
    },
    license: value?.license,
  }

  return (
    <div className='flex flex-col gap-3 rounded-md border p-3' data-testid={namePrefix}>
      <Label className='text-sm font-semibold'>{label}</Label>
      <div className='grid gap-3 sm:grid-cols-3'>
        <div className='flex flex-col gap-1 sm:col-span-1'>
          <Label className='text-xs'>{tr('Image URL')}</Label>
          <Input
            aria-label={tr('{label} URL', { label })}
            data-testid={`${namePrefix}-url`}
            value={current.url}
            placeholder={tr('/uploads/images/photo.webp')}
            onChange={(e) =>
              onChange({
                ...current,
                url: e.target.value,
              })
            }
          />
        </div>
        <div className='flex flex-col gap-1'>
          <Label className='text-xs'>{tr('Width (px)')}</Label>
          <Input
            type='number'
            aria-label={tr('{label} Width', { label })}
            data-testid={`${namePrefix}-width`}
            value={current.width}
            onChange={(e) =>
              onChange({
                ...current,
                width: Number(e.target.value) || 800,
              })
            }
          />
        </div>
        <div className='flex flex-col gap-1'>
          <Label className='text-xs'>{tr('Height (px)')}</Label>
          <Input
            type='number'
            aria-label={tr('{label} Height', { label })}
            data-testid={`${namePrefix}-height`}
            value={current.height}
            onChange={(e) =>
              onChange({
                ...current,
                height: Number(e.target.value) || 600,
              })
            }
          />
        </div>
      </div>
      <BilingualField
        label={tr('{label} Alt Text', { label })}
        namePrefix={`${namePrefix}-alt`}
        value={current.alt}
        onChange={(alt) =>
          onChange({
            ...current,
            alt,
          })
        }
      />
      <div className='flex flex-col gap-1'>
        <Label className='text-xs'>{tr('License / source')}</Label>
        <Input
          aria-label={tr('{label} License / source', { label })}
          data-testid={`${namePrefix}-license`}
          value={current.license?.source ?? ''}
          placeholder={tr('e.g. Getty Images, Unsplash, internal photo')}
          onChange={(e) => {
            const source = e.target.value
            onChange({
              ...current,
              license: source.trim()
                ? { ...current.license, source }
                : undefined,
            })
          }}
        />
      </div>
    </div>
  )
}
