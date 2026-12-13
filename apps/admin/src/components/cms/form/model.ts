import { tr } from '@/i18n/tr'
/**
 * A small description language for the content forms, so every content type gets the same behaviour: all of its fields,
 * Arabic-required and length rules, the shared zod schema, and an error that names the field.
 */
export type Option = { value: string; label: string }

type Base = { name: string; label: string; help?: string }

export type TextField = Base & {
  kind: 'text' | 'textarea'
  required?: boolean
  maxLength?: number
  placeholder?: string
  optional?: boolean
  /** Adds an "Upload a PDF" button that fills the box with the file's address. */
  pdfUpload?: boolean
  /** 'date' shows the browser's date picker; the value is still a YYYY-MM-DD string. */
  inputType?: 'date'
}
export type NumberField = Base & {
  kind: 'number'
  required?: boolean
  min?: number
  max?: number
  optional?: boolean
  /** Sent when the box is empty (records: the server keeps the old value of a key that is not sent). */
  whenEmpty?: number | null
}
/** `{ ar, en }`. `optional` leaves the key out when both are empty, or sends null when `nullable` (to clear a record's value). */
export type MlField = Base & {
  kind: 'ml'
  multiline?: boolean
  required?: boolean
  maxLength?: number
  optional?: boolean
  nullable?: boolean
  /** Saved as a plain string while there is no separate English text (phone numbers, opening hours). */
  plainWhenSingle?: boolean
}
/** `nullable`: a removed picture is sent as `null` (records); otherwise the key is left out (page sections). */
export type ImageFieldDef = Base & { kind: 'image'; required?: boolean; nullable?: boolean }

export type FieldDef =
  | TextField
  | NumberField
  /** A number or a text, kept in whichever form it was stored (estimator option values, statistics such as `20+`). */
  | (Base & { kind: 'scalar'; required?: boolean })
  | (Base & { kind: 'switch'; initial?: boolean })
  | (Base & { kind: 'select'; options: Option[]; required?: boolean; emptyLabel?: string; initial?: string })
  | (Base & { kind: 'multiselect'; options: Option[] })
  | MlField
  | ImageFieldDef
  /** `nullable`: an emptied optional block is sent as null, as for `ml`. */
  | (Base & { kind: 'group'; fields: FieldDef[]; optional?: boolean; nullable?: boolean })
  /** A repeating block: of objects (`fields`), of `{ ar, en }` values or of plain strings (`item`). */
  | (Base & { kind: 'list'; fields?: FieldDef[]; item?: 'ml' | 'text' | 'image'; multiline?: boolean; plainWhenSingle?: boolean })
  /** `{ key: number }` with the keys known in advance (price per service, factor per answer). */
  | (Base & { kind: 'numberMap'; keys: Option[] })

export type FormValue = Record<string, unknown>
export type FormErrors = Record<string, string>

const isObject = (value: unknown): value is FormValue => !!value && typeof value === 'object' && !Array.isArray(value)
const asText = (value: unknown) => (typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value))
const asMl = (value: unknown) =>
  isObject(value) ? { ar: asText(value.ar), en: asText(value.en) } : { ar: asText(value), en: '' }

export function fieldDefault(field: FieldDef, data: unknown): unknown {
  switch (field.kind) {
    case 'text':
    case 'textarea':
      return asText(data)
    case 'scalar':
      return typeof data === 'number' ? data : asText(data)
    case 'number':
      return data === undefined || data === null ? '' : data
    case 'switch':
      return typeof data === 'boolean' ? data : (field.initial ?? false)
    case 'select':
      return asText(data) || (field.initial ?? '')
    case 'multiselect':
      return Array.isArray(data) ? data : []
    case 'ml':
      return asMl(data)
    case 'image':
      // Some older records stored just the URL.
      if (typeof data === 'string') return data ? { url: data, width: 1200, height: 800, alt: { ar: '', en: '' } } : null
      return isObject(data) ? { ...data, alt: asMl(data.alt) } : null
    case 'group':
      return toFormValue(field.fields, isObject(data) ? data : {})
    case 'list': {
      const rows = Array.isArray(data) ? data : []
      if (field.fields) return rows.map((row) => toFormValue(field.fields!, isObject(row) ? row : {}))
      if (field.item === 'ml') return rows.map(asMl)
      if (field.item === 'image') return rows.map((row) => fieldDefault({ kind: 'image', name: '', label: '' }, row))
      return rows.map(asText)
    }
    case 'numberMap':
      return isObject(data) ? { ...data } : {}
  }
}

/** Stored data → editable form value. Keys the form does not show are kept, so saving never drops them. */
export function toFormValue(fields: FieldDef[], data: FormValue = {}): FormValue {
  const value: FormValue = { ...data }
  for (const field of fields) value[field.name] = fieldDefault(field, data[field.name])
  return value
}

const isBlank = (value: unknown): boolean => {
  if (value === undefined || value === null || value === false) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  if (isObject(value)) return Object.values(value).every(isBlank)
  return false
}

/** True when nothing a person typed is in this optional block (switches and pre-selected choices do not count). */
function isUntouched(fields: FieldDef[], value: FormValue): boolean {
  return fields.every((field) => {
    if (field.kind === 'switch') return true
    if (field.kind === 'select') return !value[field.name] || value[field.name] === field.initial
    if (field.kind === 'group') return isUntouched(field.fields, (value[field.name] ?? {}) as FormValue)
    return isBlank(value[field.name])
  })
}

/** Form value → the payload the API expects: empty optional parts are left out, numbers are numbers. */
export function toPayload(fields: FieldDef[], value: FormValue): FormValue {
  const payload: FormValue = { ...value }
  for (const field of fields) {
    const current = value[field.name]
    const drop = () => delete payload[field.name]
    switch (field.kind) {
      case 'text':
      case 'textarea':
        if (field.optional && isBlank(current)) drop()
        break
      case 'number':
        if (current !== '' && current !== undefined && current !== null) payload[field.name] = Number(current)
        else if (field.whenEmpty !== undefined) payload[field.name] = field.whenEmpty
        else drop()
        break
      case 'scalar':
        payload[field.name] = typeof current === 'number' ? current : asText(current).trim()
        break
      case 'select':
        if (!current) payload[field.name] = null
        if (!current && !field.emptyLabel) drop()
        break
      case 'ml':
        if (field.optional && isBlank(current)) {
          if (field.nullable) payload[field.name] = null
          else drop()
        } else if (field.plainWhenSingle && !asMl(current).en.trim()) payload[field.name] = asMl(current).ar
        break
      case 'image':
        if (isObject(current) && (!isBlank(current.url) || field.required)) break
        if (field.nullable) payload[field.name] = null
        else drop()
        break
      case 'group':
        if (field.optional && isUntouched(field.fields, current as FormValue)) {
          if (field.nullable) payload[field.name] = null
          else drop()
        } else payload[field.name] = toPayload(field.fields, current as FormValue)
        break
      case 'list': {
        const rows = (current as unknown[]) ?? []
        if (field.fields) payload[field.name] = rows.map((row) => toPayload(field.fields!, row as FormValue))
        else if (field.item === 'image') payload[field.name] = rows.filter((row) => isObject(row) && !isBlank(row.url))
        else {
          const filled = rows.filter((row) => !isBlank(row))
          // As for single `ml` fields: a plain string while there is no separate English text.
          payload[field.name] = field.plainWhenSingle ? filled.map((row) => (asMl(row).en.trim() ? row : asMl(row).ar)) : filled
        }
        break
      }
      case 'numberMap': {
        const map: Record<string, number> = {}
        for (const [key, entry] of Object.entries((current ?? {}) as FormValue)) {
          if (entry !== '' && entry !== undefined && entry !== null) map[key] = Number(entry)
        }
        payload[field.name] = map
        break
      }
    }
  }
  return payload
}

const tooLong = (value: unknown, max?: number) => max !== undefined && asText(value).length > max

/** Rules the shared schemas do not carry: required text, required Arabic, maximum lengths, required images. */
export function checkFields(fields: FieldDef[], value: FormValue, prefix = ''): FormErrors {
  const errors: FormErrors = {}
  for (const field of fields) {
    const path = prefix + field.name
    const current = value[field.name]
    switch (field.kind) {
      case 'text':
      case 'textarea':
      case 'scalar':
        if (field.required && isBlank(current)) errors[path] = tr('This field is required')
        else if (field.kind !== 'scalar' && tooLong(current, field.maxLength))
          errors[path] = tr('Must be {maxLength} characters or fewer', { maxLength: field.maxLength })
        break
      case 'number': {
        const empty = current === '' || current === undefined || current === null
        if (field.required && empty) errors[path] = tr('This field is required')
        else if (!empty && field.min !== undefined && Number(current) < field.min) errors[path] = tr('Must be at least {min}', { min: field.min })
        else if (!empty && field.max !== undefined && Number(current) > field.max) errors[path] = tr('Must be at most {max}', { max: field.max })
        break
      }
      case 'select':
        if (field.required && !current) errors[path] = tr('Choose a value')
        break
      case 'ml': {
        const ml = asMl(current)
        if (field.optional && isBlank(ml)) break
        if (field.required && !ml.ar.trim()) errors[`${path}.ar`] = tr('Arabic text is required')
        for (const lang of ['ar', 'en'] as const) {
          if (tooLong(ml[lang], field.maxLength)) errors[`${path}.${lang}`] = tr('Must be {maxLength} characters or fewer', { maxLength: field.maxLength })
        }
        break
      }
      case 'image':
        if (field.required && (!isObject(current) || isBlank(current.url))) errors[`${path}.url`] = tr('An image is required')
        break
      case 'group':
        if (field.optional && isUntouched(field.fields, current as FormValue)) break
        Object.assign(errors, checkFields(field.fields, current as FormValue, `${path}.`))
        break
      case 'list':
        if (field.fields) {
          ;((current as FormValue[]) ?? []).forEach((row, index) =>
            Object.assign(errors, checkFields(field.fields!, row, `${path}.${index}.`)),
          )
        }
        break
    }
  }
  return errors
}

type Schema = {
  safeParse: (data: unknown) => { success: boolean; error?: { issues: Array<{ path: PropertyKey[]; message: string }> } }
}

/** Validates the form; `payload` is what to send when `errors` is empty. */
export function validateForm(fields: FieldDef[], value: FormValue, schema?: Schema) {
  const errors = checkFields(fields, value)
  const payload = toPayload(fields, value)
  const result = schema?.safeParse(payload)
  if (result && !result.success) {
    for (const issue of result.error!.issues) {
      const path = issue.path.map(String).join('.') || 'form'
      // Our own message for a field is clearer than the schema's.
      if (!errors[path] && !Object.keys(errors).some((key) => key === path || key.startsWith(`${path}.`))) {
        errors[path] = issue.message
      }
    }
  }
  return { errors, payload }
}

/** `hero.actions.0.label.ar` → `Hero › Buttons › 1 › Label (Arabic)`. */
export function describePath(fields: FieldDef[], path: string): string {
  const parts: string[] = []
  let current: FieldDef[] = fields
  let field: FieldDef | undefined
  for (const segment of path.split('.')) {
    if (/^\d+$/.test(segment)) parts.push(`#${Number(segment) + 1}`)
    else if (segment === 'ar') parts.push(tr('(Arabic)'))
    else if (segment === 'en') parts.push(tr('(English)'))
    else {
      field = current.find((entry) => entry.name === segment)
      parts.push(field?.label ?? segment)
      if (field?.kind === 'group') current = field.fields
      else if (field?.kind === 'list' && field.fields) current = field.fields
      else current = []
    }
  }
  return parts.join(' › ').replace(/ › \(/g, ' (')
}

/** Field errors from an API 400: `{ errors: [{ field | path, message }] }` or `{ error: ["path: message"] }`. */
export function serverErrors(err: unknown): FormErrors {
  const data = (err as { response?: { data?: { errors?: unknown; error?: unknown } } } | null)?.response?.data
  const result: FormErrors = {}
  if (Array.isArray(data?.errors)) {
    for (const entry of data.errors as Array<Record<string, unknown>>) {
      if (entry && typeof entry === 'object') {
        if ('field' in entry && typeof entry.field === 'string' && typeof entry.message === 'string') {
          result[entry.field] = entry.message
        } else if ('path' in entry && Array.isArray(entry.path) && typeof entry.message === 'string') {
          result[entry.path.map(String).join('.')] = entry.message
        } else {
          for (const [key, val] of Object.entries(entry)) {
            if (typeof val === 'string') result[key] = val
          }
        }
      }
    }
  }
  if (Array.isArray(data?.error)) {
    for (const line of data.error as string[]) {
      const [path, ...rest] = String(line).split(': ')
      result[rest.length ? path! : 'form'] = rest.join(': ') || String(line)
    }
  }
  return result
}
