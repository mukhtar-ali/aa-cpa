import { pickText, tr } from '@/i18n/tr'
import type { FieldDef, FormValue, Option } from '@/components/cms/form'

type Question = {
  id?: string
  type?: string
  options?: Array<{ id?: string; value?: string | number; label?: { ar?: string; en?: string } }>
}

/** The answers of one of the four questions the fee calculator reads (either id spelling). */
function answersOf(value: FormValue, ...ids: string[]): Option[] {
  const questions = (value.questions as Question[] | undefined) ?? []
  const question = questions.find((entry) => entry.id && ids.includes(entry.id))
  return (question?.options ?? [])
    .map((option) => {
      const key = String(option.value || option.id || '')
      return { value: key, label: pickText(option.label) || key }
    })
    .filter((option) => option.value)
}

const questionFields: FieldDef[] = [
  { kind: 'text', name: 'id', label: tr('Question id'), required: true, help: tr('The calculator reads: service, revenue, entities, books.') },
  { kind: 'ml', name: 'title', label: tr('Question'), required: true },
  { kind: 'ml', name: 'subtitle', label: tr('Hint'), optional: true },
  {
    kind: 'select',
    name: 'type',
    label: tr('Answer style'),
    initial: 'select',
    required: true,
    options: [
      { value: 'select', label: tr('Drop-down') },
      { value: 'radio', label: tr('Buttons') },
      { value: 'number', label: tr('Number') },
    ],
  },
  {
    kind: 'list',
    name: 'options',
    label: tr('Answers'),
    fields: [
      { kind: 'text', name: 'id', label: tr('Answer id'), required: true },
      { kind: 'ml', name: 'label', label: tr('Answer'), required: true },
      { kind: 'scalar', name: 'value', label: tr('Value (used for pricing)'), required: true },
    ],
  },
]

/** The price inputs follow the questions: one base fee per service answer and one factor per other answer. */
export function estimatorFields(value: FormValue): FieldDef[] {
  const revenue = answersOf(value, 'revenue', 'revenue_scale')
  const asked = ((value.questions as Question[] | undefined) ?? []).find((entry) => entry.id === 'revenue' || entry.id === 'revenue_scale')
  // A typed amount (or numeric answers) is priced by bands; named answers by a factor each.
  const revenueIsAmount = asked?.type === 'number' || (revenue.length > 0 && revenue.every((option) => /^\d+(\.\d+)?$/.test(option.value)))
  const factors = (name: string, label: string, keys: Option[]): FieldDef => ({
    kind: 'numberMap',
    name,
    label,
    keys,
    help: tr('1 leaves the fee unchanged; 1.3 adds 30%.'),
  })
  return [
    {
      kind: 'select',
      name: 'status',
      label: tr('Approval status'),
      required: true,
      initial: 'draft',
      options: [
        { value: 'draft', label: tr('Draft (hidden from the public site)') },
        { value: 'approved', label: tr('Approved (shown on the public site)') },
      ],
    },
    { kind: 'text', name: 'currency', label: tr('Currency'), required: true },
    { kind: 'number', name: 'spreadPercent', label: tr('Range spread (%)'), required: true, min: 0, max: 100 },
    { kind: 'number', name: 'roundingTo', label: tr('Round to the nearest'), required: true, min: 1 },
    { kind: 'ml', name: 'disclaimer', label: tr('Disclaimer'), required: true, multiline: true },
    {
      kind: 'group',
      name: 'pricing',
      label: tr('Prices'),
      fields: [
        {
          kind: 'numberMap',
          name: 'serviceBases',
          label: tr('Base fee per service'),
          keys: answersOf(value, 'service', 'service_type'),
        },
        revenueIsAmount
          ? {
              kind: 'list',
              name: 'revenueBands',
              label: tr('Revenue bands'),
              fields: [
                { kind: 'number', name: 'maxRevenue', label: tr('Revenue up to'), required: true, min: 0 },
                { kind: 'number', name: 'factor', label: tr('Factor'), required: true, min: 0 },
              ],
            }
          : factors('revenueBandFactors', tr('Factor per revenue answer'), revenue),
        factors('entityFactors', tr('Factor per entity answer'), answersOf(value, 'entities', 'entity_type')),
        factors('booksFactors', tr('Factor per bookkeeping answer'), answersOf(value, 'books', 'books_condition')),
      ],
    },
    { kind: 'list', name: 'questions', label: tr('Questions'), fields: questionFields },
  ]
}
