import { tr } from '@/i18n/tr'
import { useRef, useState } from 'react'
import { ImageIcon, Loader2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { validateImageFile } from '@/lib/file-validation'
import { uploadImage } from '@/lib/upload-api'
import { useUpload } from './upload-tracker'

export type ImageSize = { width: number; height: number }

interface ImageUploadFieldProps {
  value?: string
  /** `size` comes with a new upload when `measure` is given. */
  onChange: (url: string, size?: ImageSize) => void
  /** Reads an uploaded picture's size, as part of the upload. */
  measure?: (url: string) => Promise<ImageSize>
  disabled?: boolean
}

export function ImageUploadField({ value, onChange, measure, disabled }: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [isDragOver, setIsDragOver] = useState(false)
  const run = useUpload<{ url: string; size?: ImageSize }>(({ url, size }) => onChange(url, size))

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return

    const result = validateImageFile(file)
    if (!result.valid) {
      toast.error(result.error)
      return
    }

    setIsUploading(true)
    setProgress(0)
    try {
      await run(async () => {
        const url = await uploadImage(result.file, setProgress)
        return { url, size: await measure?.(url) }
      })
      toast.success(tr('Image uploaded'))
    } catch {
      toast.error(tr('Failed to upload image'))
    } finally {
      setIsUploading(false)
    }
  }

  const openPicker = () => {
    if (!disabled && !isUploading) inputRef.current?.click()
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        className={[
          'group relative flex h-40 w-full items-center justify-center overflow-hidden rounded-lg border transition-colors',
          isDragOver ? 'border-primary bg-primary/5' : 'border-input bg-muted/30',
          disabled || isUploading ? 'cursor-not-allowed opacity-70' : 'cursor-pointer',
        ].join(' ')}
        onClick={openPicker}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled && !isUploading) setIsDragOver(true)
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragOver(false)
          if (!disabled && !isUploading) void handleFile(e.dataTransfer.files?.[0])
        }}
      >
        {isUploading ? (
          <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
            <span>{tr('Uploading')}{progress > 0 ? ` ${progress}%` : '...'}</span>
          </div>
        ) : value ? (
          <>
            <img src={value} alt="" className="size-full object-cover transition-transform group-hover:scale-105" />
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <Button type="button" variant="secondary" size="sm" onClick={openPicker}>
                <Upload className="size-4" />{' '}{tr('Change')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation()
                  onChange('')
                }}
              >
                <X className="size-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <ImageIcon className="size-8" />
            <p className="text-xs">{tr('Click or drag an image to upload')}</p>
          </div>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,image/svg+xml"
        disabled={disabled || isUploading}
        onChange={(e) => {
          void handleFile(e.target.files?.[0])
          e.target.value = ''
        }}
        className="hidden"
      />
    </div>
  )
}
