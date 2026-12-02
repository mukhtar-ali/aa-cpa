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
      return { value: key, label: option.label?.en || option.label?.ar || key }
    })
    .filter((option) => option.value)
}

const questionFields: FieldDef[] = [
  { kind: 'text', name: 'id', label: 'Question id', required: true, help: 'The calculator reads: service, revenue, entities, books.' },
  { kind: 'ml', name: 'title', label: 'Question', required: true },
  { kind: 'ml', name: 'subtitle', label: 'Hint', optional: true },
  {
    kind: 'select',
    name: 'type',
    label: 'Answer style',
    initial: 'select',
    required: true,
    options: [
      { value: 'select', label: 'Drop-down' },
      { value: 'radio', label: 'Buttons' },
      { value: 'number', label: 'Number' },
    ],
  },
  {
    kind: 'list',
    name: 'options',
    label: 'Answers',
    fields: [
      { kind: 'text', name: 'id', label: 'Answer id', required: true },
      { kind: 'ml', name: 'label', label: 'Answer', required: true },
      { kind: 'scalar', name: 'value', label: 'Value (used for pricing)', required: true },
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
    help: '1 leaves the fee unchanged; 1.3 adds 30%.',
  })
  return [
    {
      kind: 'select',
      name: 'status',
      label: 'Approval status',
      required: true,
      initial: 'draft',
      options: [
        { value: 'draft', label: 'Draft (hidden from the public site)' },
        { value: 'approved', label: 'Approved (shown on the public site)' },
      ],
    },
    { kind: 'text', name: 'currency', label: 'Currency', required: true },
    { kind: 'number', name: 'spreadPercent', label: 'Range spread (%)', required: true, min: 0, max: 100 },
    { kind: 'number', name: 'roundingTo', label: 'Round to the nearest', required: true, min: 1 },
    { kind: 'ml', name: 'disclaimer', label: 'Disclaimer', required: true, multiline: true },
    {
      kind: 'group',
      name: 'pricing',
      label: 'Prices',
      fields: [
        {
          kind: 'numberMap',
          name: 'serviceBases',
          label: 'Base fee per service',
          keys: answersOf(value, 'service', 'service_type'),
        },
        revenueIsAmount
          ? {
              kind: 'list',
              name: 'revenueBands',
              label: 'Revenue bands',
              fields: [
                { kind: 'number', name: 'maxRevenue', label: 'Revenue up to', required: true, min: 0 },
                { kind: 'number', name: 'factor', label: 'Factor', required: true, min: 0 },
              ],
            }
          : factors('revenueBandFactors', 'Factor per revenue answer', revenue),
        factors('entityFactors', 'Factor per entity answer', answersOf(value, 'entities', 'entity_type')),
        factors('booksFactors', 'Factor per bookkeeping answer', answersOf(value, 'books', 'books_condition')),
      ],
    },
    { kind: 'list', name: 'questions', label: 'Questions', fields: questionFields },
  ]
}
