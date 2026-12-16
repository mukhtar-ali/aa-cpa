import { tr } from '@/i18n/tr'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { BilingualField, type MultiLangValue } from './BilingualField'

const empty = (): MultiLangValue => ({ ar: '', en: '' })

function RowsHeader({ title, count, addLabel, onAdd }: { title: string; count: number; addLabel: string; onAdd: () => void }) {
  return (
    <div className='flex items-center justify-between'>
      <Label>
        {title} ({count})
      </Label>
      <Button type='button' variant='outline' size='sm' onClick={onAdd}>
        <Plus className='' />
        {addLabel}
      </Button>
    </div>
  )
}

function RemoveRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type='button' variant='ghost' size='icon' className='text-destructive' aria-label={label} onClick={onClick}>
      <Trash2 className='size-4' />
    </Button>
  )
}

/** Article tags (FR-011): a list of short bilingual labels. Rows left completely empty are not saved. */
export function TagRows({
  rows,
  onChange,
  language,
  errorFor,
}: {
  rows: MultiLangValue[]
  onChange: (next: MultiLangValue[]) => void
  language: 'ar' | 'en'
  errorFor: (index: number) => string | undefined
}) {
  return (
    <div className='flex flex-col gap-2 rounded-lg border p-3' data-testid='article-tags'>
      <RowsHeader title={tr('Tags')} count={rows.length} addLabel={tr('Add tag')} onAdd={() => onChange([...rows, empty()])} />
      <p className='text-xs text-muted-foreground'>{tr('Shown at the foot of the article.')}</p>
      {rows.map((row, index) => (
        <div key={index} className='flex items-end gap-2'>
          <div className='flex-1'>
            <BilingualField
              name={`tag-${index}`}
              label={tr('Tag #{value}', { value: index + 1 })}
              activeLanguage={language}
              value={row}
              errorAr={errorFor(index)}
              onChange={(value) => onChange(rows.map((r, i) => (i === index ? value : r)))}
            />
          </div>
          <RemoveRow label={tr('Remove tag {value}', { value: index + 1 })} onClick={() => onChange(rows.filter((_, i) => i !== index))} />
        </div>
      ))}
    </div>
  )
}

export type BenefitRow = { title: MultiLangValue; body: MultiLangValue }

/** Job benefits (FR-013): a title and a short text per benefit. Rows left completely empty are not saved. */
export function BenefitRows({
  rows,
  onChange,
  language,
  errorFor,
}: {
  rows: BenefitRow[]
  onChange: (next: BenefitRow[]) => void
  language: 'ar' | 'en'
  errorFor: (index: number) => string | undefined
}) {
  const update = (index: number, patch: Partial<BenefitRow>) => onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  return (
    <div className='flex flex-col gap-2 rounded-lg border p-3' data-testid='job-benefits'>
      <RowsHeader title={tr('Benefits')} count={rows.length} addLabel={tr('Add benefit')} onAdd={() => onChange([...rows, { title: empty(), body: empty() }])} />
      <p className='text-xs text-muted-foreground'>{tr('Shown in the Benefits section of the job page.')}</p>
      {rows.map((row, index) => (
        <div key={index} className='flex items-start gap-2 rounded-md border p-2'>
          <div className='flex-1 flex flex-col gap-2'>
            <BilingualField
              name={`benefit-title-${index}`}
              label={tr('Benefit #{value} title', { value: index + 1 })}
              activeLanguage={language}
              value={row.title}
              errorAr={errorFor(index)}
              onChange={(title) => update(index, { title })}
            />
            <BilingualField
              name={`benefit-body-${index}`}
              label={tr('Benefit #{value} text', { value: index + 1 })}
              activeLanguage={language}
              multiline
              rows={2}
              value={row.body}
              onChange={(body) => update(index, { body })}
            />
          </div>
          <RemoveRow label={tr('Remove benefit {value}', { value: index + 1 })} onClick={() => onChange(rows.filter((_, i) => i !== index))} />
        </div>
      ))}
    </div>
  )
}

/**
 * Tick the related items. Ids that are selected but not in the list (e.g. removed since) are kept as they are, so
 * saving an unrelated change never drops a link silently.
 */
export function RelatedChecklist({
  title,
  help,
  options,
  selected,
  onChange,
  isLoading,
  loadError,
}: {
  title: string
  help: string
  options: { id: string; label: string }[]
  selected: string[]
  onChange: (next: string[]) => void
  isLoading?: boolean
  loadError?: boolean
}) {
  return (
    <fieldset className='flex flex-col gap-2 rounded-lg border p-3' data-testid={`related-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <legend className='px-1 text-sm font-medium mb-2'>
        {title} ({selected.length})
      </legend>
      <p className='text-xs text-muted-foreground'>{help}</p>
      {isLoading ? (
        <p className='text-sm text-muted-foreground'>{tr('Loading…')}</p>
      ) : loadError ? (
        <p className='text-sm text-destructive'>{tr('Could not load the list. The links already saved are kept.')}</p>
      ) : options.length === 0 ? (
        <p className='text-sm text-muted-foreground'>{tr('Nothing to choose yet.')}</p>
      ) : (
        <div className='grid max-h-40 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2'>
          {options.map((option) => (
            <label key={option.id} className='flex items-center gap-2 text-sm'>
              <Checkbox
                checked={selected.includes(option.id)}
                onCheckedChange={(checked) =>
                  onChange(checked ? [...selected, option.id] : selected.filter((id) => id !== option.id))
                }
              />
              <bdi>{option.label}</bdi>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  )
}
