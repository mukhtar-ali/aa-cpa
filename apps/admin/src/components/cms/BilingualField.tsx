import { tr, trAny } from '@/i18n/tr'
import React, { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'

export interface MultiLangValue {
  ar: string
  en: string
}

export interface BilingualFieldProps {
  label: string
  name?: string
  namePrefix?: string
  value?: MultiLangValue | null
  onChange: (next: MultiLangValue) => void
  multiline?: boolean
  type?: 'text' | 'textarea' | string
  rows?: number
  required?: boolean
  requiredAr?: boolean
  placeholderAr?: string
  placeholderEn?: string
  error?: string
  errorAr?: string
  errorEn?: string
  activeLanguage?: 'ar' | 'en'
}

export function BilingualField({
  label,
  name,
  namePrefix,
  value,
  onChange,
  multiline = false,
  type,
  rows,
  required = false,
  requiredAr = false,
  placeholderAr = 'أدخل النص بالعربية...',
  placeholderEn = tr('Enter English text (optional)...'),
  error,
  errorAr,
  errorEn,
  activeLanguage,
}: BilingualFieldProps) {
  const prefix = namePrefix || name || 'bilingual'
  const isArRequired = required || requiredAr
  // Follows the surrounding form's language tab, and the field's own buttons still switch just this field. (They did
  // nothing when `activeLanguage` was given, e.g. every list row in the job dialog.)
  const [activeTab, setActiveTab] = useState<'ar' | 'en'>(activeLanguage ?? 'ar')
  const [followed, setFollowed] = useState(activeLanguage)
  if (activeLanguage !== followed) {
    setFollowed(activeLanguage)
    if (activeLanguage) setActiveTab(activeLanguage)
  }
  const current: MultiLangValue = {
    ar: value?.ar ?? '',
    en: value?.en ?? '',
  }

  const handleTextChange = (lang: 'ar' | 'en', text: string) => {
    onChange({
      ...current,
      [lang]: text,
    })
  }

  const isMultiline = multiline || type === 'textarea'
  const FieldComponent = isMultiline ? Textarea : Input

  return (
    <div className='flex flex-col gap-2' data-testid={`bilingual-field-${prefix}`}>
      <div className='flex items-center justify-between'>
        <Label className='text-sm font-medium'>
          {label}
          {isArRequired && <span className='ms-1 text-destructive'>*</span>}
        </Label>
        <div className='inline-flex rounded-md border bg-muted p-0.5 text-xs' role='tablist'>
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'ar'}
            data-testid={`${prefix}-tab-ar`}
            onClick={() => setActiveTab('ar')}
            className={`rounded px-2.5 py-1 font-medium transition ${
              activeTab === 'ar'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tr('العربية (AR)')}{isArRequired ? ' *' : ''}
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={activeTab === 'en'}
            data-testid={`${prefix}-tab-en`}
            onClick={() => setActiveTab('en')}
            className={`rounded px-2.5 py-1 font-medium transition ${
              activeTab === 'en'
                ? 'bg-background text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tr('English (EN)')}
          </button>
        </div>
      </div>

      <div className={activeTab === 'ar' ? 'flex flex-col gap-1' : 'hidden'}>
        <FieldComponent
          dir='rtl'
          aria-label={tr('{label} (AR)', { label })}
          data-testid={`${prefix}-input-ar`}
          value={current.ar}
          placeholder={placeholderAr}
          rows={isMultiline ? rows : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            handleTextChange('ar', e.target.value)
          }
        />
        {(errorAr || error) && (
          <p className='text-xs text-destructive' role='alert'>
            {trAny(errorAr || error || '')}
          </p>
        )}
      </div>

      <div className={activeTab === 'en' ? 'flex flex-col gap-1' : 'hidden'}>
        <FieldComponent
          dir='ltr'
          aria-label={tr('{label} (EN)', { label })}
          data-testid={`${prefix}-input-en`}
          value={current.en}
          placeholder={placeholderEn}
          rows={isMultiline ? rows : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            handleTextChange('en', e.target.value)
          }
        />
        {(errorEn || error) && (
          <p className='text-xs text-destructive' role='alert'>
            {trAny(errorEn || error || '')}
          </p>
        )}
      </div>
    </div>
  )
}
