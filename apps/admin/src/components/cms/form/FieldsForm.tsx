import { tr, trAny } from '@/i18n/tr'
import { useId } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { PdfUploadButton } from '@/components/upload/pdf-upload-button'
import { useUploading } from '@/components/upload/upload-tracker'
import { BilingualField, type MultiLangValue } from '../BilingualField'
import { ImageInput, type ImageValue } from './ImageInput'
import { fieldDefault, toFormValue, type FieldDef, type FormErrors, type FormValue } from './model'

interface Props {
  fields: FieldDef[]
  value: FormValue
  onChange: (next: FormValue) => void
  errors?: FormErrors
  /** Path of `value` inside the whole form, used for errors and input names. */
  prefix?: string
}

export function FieldsForm({ fields, value, onChange, errors = {}, prefix = '' }: Props) {
  return (
    <div className='flex flex-col gap-4'>
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          path={prefix + field.name}
          value={value[field.name]}
          errors={errors}
          onChange={(next) => onChange({ ...value, [field.name]: next })}
        />
      ))}
    </div>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className='text-xs text-destructive' role='alert'>
      {trAny(message)}
    </p>
  )
}

function Field({
  field,
  path,
  value,
  onChange,
  errors,
}: {
  field: FieldDef
  path: string
  value: unknown
  onChange: (next: unknown) => void
  errors: FormErrors
}) {
  const id = useId()
  const uploading = useUploading()
  const name = path.replace(/\./g, '-')
  const error = errors[path]
  const help = field.help ? <p className='text-xs text-muted-foreground'>{field.help}</p> : null
  const star = 'required' in field && field.required ? <span className='ms-1 text-destructive'>*</span> : null

  switch (field.kind) {
    case 'text':
    case 'textarea':
    case 'scalar':
    case 'number': {
      const Control = field.kind === 'textarea' ? Textarea : Input
      return (
        <div className='flex flex-col gap-1'>
          <Label htmlFor={id}>
            {field.label}
            {star}
          </Label>
          <Control
            id={id}
            data-testid={`field-${name}`}
            type={field.kind === 'number' ? 'number' : 'inputType' in field && field.inputType ? field.inputType : undefined}
            step={field.kind === 'number' ? 'any' : undefined}
            dir='auto'
            placeholder={'placeholder' in field ? field.placeholder : undefined}
            aria-invalid={Boolean(error)}
            value={String(value ?? '')}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value)}
          />
          {'pdfUpload' in field && field.pdfUpload ? <PdfUploadButton name={name} onUploaded={onChange} /> : null}
          {help}
          <FieldError message={error} />
        </div>
      )
    }
    case 'switch':
      return (
        <div className='flex flex-col gap-1'>
          <div className='flex items-center gap-2'>
            <Switch id={id} data-testid={`field-${name}`} checked={Boolean(value)} onCheckedChange={onChange} />
            <Label htmlFor={id}>{field.label}</Label>
          </div>
          {help}
        </div>
      )
    case 'select': {
      const EMPTY_SELECT_VALUE = '__empty__'
      const strValue = String(value ?? '')
      const hasExplicitEmpty = field.options.some((o) => o.value === '')
      const hasEmptyOption = field.emptyLabel !== undefined && !hasExplicitEmpty
      const selectValue = hasEmptyOption || hasExplicitEmpty ? (strValue || EMPTY_SELECT_VALUE) : strValue
      return (
        <div className='flex flex-col gap-1'>
          <Label htmlFor={id}>
            {field.label}
            {star}
          </Label>
          <Select
            value={selectValue}
            onValueChange={(next) => onChange(next === EMPTY_SELECT_VALUE ? '' : next)}
          >
            <SelectTrigger
              id={id}
              data-testid={`field-${name}`}
              className='w-full'
              aria-invalid={Boolean(error)}
            >
              <SelectValue placeholder={field.emptyLabel ?? tr('Choose…')} />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {hasEmptyOption && (
                  <SelectItem value={EMPTY_SELECT_VALUE}>{field.emptyLabel}</SelectItem>
                )}
                {field.options.map((option) => (
                  <SelectItem key={option.value} value={option.value || EMPTY_SELECT_VALUE}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {help}
          <FieldError message={error} />
        </div>
      )
    }
    case 'multiselect': {
      const selected = (value as string[]) ?? []
      return (
        <fieldset className='flex flex-col gap-2' data-testid={`field-${name}`}>
          <legend className='text-sm font-medium mb-2'>{field.label}</legend>
          {field.options.length === 0 && <p className='text-xs text-muted-foreground'>{tr('Nothing to choose yet.')}</p>}
          <div className='flex flex-wrap gap-x-4 gap-y-2'>
            {field.options.map((option) => (
              <label key={option.value} className='flex items-center gap-2 text-sm'>
                <Checkbox
                  checked={selected.includes(option.value)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked === true ? [...selected, option.value] : selected.filter((entry) => entry !== option.value),
                    )
                  }
                />
                {option.label}
              </label>
            ))}
          </div>
          {help}
          <FieldError message={error} />
        </fieldset>
      )
    }
    case 'ml':
      return (
        <div className='flex flex-col gap-1'>
          <BilingualField
            label={field.label}
            namePrefix={name}
            multiline={field.multiline}
            requiredAr={field.required}
            value={value as MultiLangValue}
            errorAr={errors[`${path}.ar`] ?? error}
            errorEn={errors[`${path}.en`]}
            onChange={onChange}
          />
          {help}
        </div>
      )
    case 'image': {
      const input = (
        <ImageInput
          label={field.required ? `${field.label} *` : field.label}
          name={name}
          value={value as ImageValue | null}
          error={errors[`${path}.url`] ?? error}
          onChange={onChange}
        />
      )
      return help ? (
        <div className='flex flex-col gap-1'>
          {input}
          {help}
        </div>
      ) : (
        input
      )
    }
    case 'group':
      return (
        <fieldset className='flex flex-col gap-3 rounded-md border p-3' data-testid={`group-${name}`}>
          <legend className='px-1 text-sm font-semibold mb-3'>
            {field.label}
            {field.optional && <span className='ms-1 font-normal text-muted-foreground'>{tr('(optional)')}</span>}
          </legend>
          {help}
          <FieldsForm
            fields={field.fields}
            value={value as FormValue}
            onChange={onChange}
            errors={errors}
            prefix={`${path}.`}
          />
          <FieldError message={error} />
        </fieldset>
      )
    case 'list': {
      const rows = (value as unknown[]) ?? []
      const replace = (index: number, next: unknown) => onChange(rows.map((row, i) => (i === index ? next : row)))
      const move = (from: number, to: number) => {
        const next = [...rows]
        const [row] = next.splice(from, 1)
        next.splice(to, 0, row)
        onChange(next)
      }
      const add = () => {
        const blank = field.fields
          ? toFormValue(field.fields)
          : field.item === 'ml'
            ? { ar: '', en: '' }
            : field.item === 'image'
              ? fieldDefault({ kind: 'image', name: '', label: '' }, { url: '' })
              : ''
        onChange([...rows, blank])
      }
      return (
        <fieldset className='flex flex-col gap-3 rounded-md border p-3' data-testid={`list-${name}`}>
          <legend className='px-1 text-sm font-semibold mb-3'>{field.label}</legend>
          {help}
          {rows.map((row, index) => (
            // Rows have no identity of their own; the order buttons move values, not components.
            <div key={index} className='flex flex-col gap-3 rounded-md bg-muted/40 p-3'>
              <div className='flex items-center justify-between'>
                <span className='text-xs font-medium text-muted-foreground'>#{index + 1}</span>
                <div className='flex gap-1'>
                  <Button type='button' variant='ghost' size='icon' disabled={uploading || index === 0} aria-label={tr('Move {label} {value} up', { label: field.label, value: index + 1 })} onClick={() => move(index, index - 1)}>
                    <ArrowUp className='size-4' />
                  </Button>
                  <Button type='button' variant='ghost' size='icon' disabled={uploading || index === rows.length - 1} aria-label={tr('Move {label} {value} down', { label: field.label, value: index + 1 })} onClick={() => move(index, index + 1)}>
                    <ArrowDown className='size-4' />
                  </Button>
                  <Button type='button' variant='ghost' size='icon' disabled={uploading} aria-label={tr('Remove {label} {value}', { label: field.label, value: index + 1 })} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
                    <Trash2 className='size-4' />
                  </Button>
                </div>
              </div>
              {field.fields ? (
                <FieldsForm
                  fields={field.fields}
                  value={row as FormValue}
                  onChange={(next) => replace(index, next)}
                  errors={errors}
                  prefix={`${path}.${index}.`}
                />
              ) : (
                <Field
                  field={
                    field.item === 'ml'
                      ? { kind: 'ml', name: String(index), label: `${field.label} ${index + 1}`, multiline: field.multiline }
                      : field.item === 'image'
                        ? { kind: 'image', name: String(index), label: `${field.label} ${index + 1}` }
                        : { kind: 'text', name: String(index), label: `${field.label} ${index + 1}` }
                  }
                  path={`${path}.${index}`}
                  value={row}
                  errors={errors}
                  onChange={(next) => replace(index, next)}
                />
              )}
            </div>
          ))}
          <Button className='self-start' type='button' variant='outline' size='sm' data-testid={`add-${name}`} onClick={add}>
            <Plus className='size-4' />{' '}{tr('Add')}
          </Button>
          <FieldError message={error} />
        </fieldset>
      )
    }
    case 'numberMap': {
      const map = (value ?? {}) as Record<string, unknown>
      return (
        <fieldset className='flex flex-col gap-2 rounded-md border p-3' data-testid={`field-${name}`}>
          <legend className='px-1 text-sm font-semibold mb-2'>{field.label}</legend>
          {help}
          {field.keys.length === 0 && <p className='text-xs text-muted-foreground'>{tr('Add the answers to the matching question first.')}</p>}
          <div className='grid gap-3 sm:grid-cols-2'>
            {field.keys.map((key) => (
              <label key={key.value} className='flex flex-col gap-1 text-sm'>
                <span>{key.label}</span>
                <Input
                  type='number'
                  step='any'
                  data-testid={`field-${name}-${key.value}`}
                  value={String(map[key.value] ?? '')}
                  onChange={(e) => onChange({ ...map, [key.value]: e.target.value })}
                />
                <FieldError message={errors[`${path}.${key.value}`]} />
              </label>
            ))}
          </div>
          <FieldError message={error} />
        </fieldset>
      )
    }
  }
}
