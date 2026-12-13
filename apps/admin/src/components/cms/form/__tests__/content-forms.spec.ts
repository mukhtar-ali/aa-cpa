import { describe, expect, it } from 'vitest'
import {
  AboutPageSectionSchema,
  ArticleCategoryFormSchema,
  ArticlesPageSectionSchema,
  AuthorFormSchema,
  CareersPageSectionSchema,
  ClientLogoFormSchema,
  ContactPageSectionSchema,
  CredentialFormSchema,
  DEFAULT_ESTIMATOR_CONFIG,
  EstimatorConfigSchema,
  FaqItemFormSchema,
  HomePageSectionSchema,
  JobDepartmentFormSchema,
  LegalPageSectionSchema,
  OfficeFormSchema,
  SectorFormSchema,
  SectorsPageSectionSchema,
  ServiceFormSchema,
  ServicesPageSectionSchema,
  ServiceSharedSectionSchema,
  SiteChromeSectionSchema,
  TestimonialFormSchema,
} from '@repo/shared'
import { estimatorFields } from '@/features/estimator/fields'
import * as f from '@/features/content/fields'
import { seedEstimatorConfig } from '../../../../../../api/prisma/seed-content/estimator'
import { seedPages } from '../../../../../../api/prisma/seed-content/pages'
import { describePath, serverErrors, toFormValue, validateForm, type FieldDef, type FormValue } from '../model'

const ml = (ar: string, en = '') => ({ ar, en })
const picture = { url: '/uploads/a.webp', width: 10, height: 10, alt: ml('') }

/** A person fills only what is marked required, starting from an empty form. */
function fillRequired(fields: FieldDef[], value: FormValue) {
  for (const field of fields) {
    if (!('required' in field) || !field.required) continue
    if (field.kind === 'ml') value[field.name] = ml('نص')
    else if (field.kind === 'image') value[field.name] = picture
    else if (field.kind === 'text') value[field.name] = field.name === 'slug' ? 'a-slug' : 'text'
    else if (field.kind === 'select') value[field.name] = value[field.name] || field.options[0]!.value
  }
  return value
}

const records: Array<[string, FieldDef[], Parameters<typeof validateForm>[2]]> = [
  ['author', f.authorFields, AuthorFormSchema],
  ['category', f.articleCategoryFields, ArticleCategoryFormSchema],
  ['department', f.jobDepartmentFields, JobDepartmentFormSchema],
  ['office', f.officeFields, OfficeFormSchema],
  ['question', f.faqFields([]), FaqItemFormSchema],
  ['testimonial', f.testimonialFields, TestimonialFormSchema],
  ['client logo', f.clientLogoFields, ClientLogoFormSchema],
  ['credential', f.credentialFields, CredentialFormSchema],
  ['service', f.serviceFields([]), ServiceFormSchema],
  ['sector', f.sectorFields([]), SectorFormSchema],
]

describe('record forms', () => {
  it.each(records)('a new %s with only the required fields is valid', (_, fields, schema) => {
    const { errors } = validateForm(fields, fillRequired(fields, toFormValue(fields)), schema)
    expect(errors).toEqual({})
  })

  it.each(records)('an empty %s names every missing field', (_, fields, schema) => {
    const { errors } = validateForm(fields, toFormValue(fields), schema)
    expect(Object.keys(errors).length).toBeGreaterThan(0)
    for (const path of Object.keys(errors)) expect(describePath(fields, path)).not.toBe('')
  })

  it('reloads a saved record and keeps it valid (nulls from the API included)', () => {
    const saved = { id: '1', city: ml('الرياض'), address: ml('طريق'), mapUrl: null, mapX: null, mapY: null, image: null, isHeadquarters: false, order: 0, isPublished: true }
    const { errors, payload } = validateForm(f.officeFields, toFormValue(f.officeFields, saved), OfficeFormSchema)
    expect(errors).toEqual({})
    expect(payload).toMatchObject({ mapUrl: '', image: null, mapX: null, mapY: null, isPublished: true })
  })

  it('edits office coordinates: decimals kept, out-of-range refused, emptied ones cleared (ADM-16)', () => {
    const saved = { id: '1', city: ml('الرياض'), address: ml('طريق'), mapUrl: null, mapX: null, mapY: null, latitude: 24.7136, longitude: 46.6753, image: null, isHeadquarters: true, order: 0, isPublished: true }
    const kept = validateForm(f.officeFields, toFormValue(f.officeFields, saved), OfficeFormSchema)
    expect(kept.errors).toEqual({})
    expect(kept.payload).toMatchObject({ latitude: 24.7136, longitude: 46.6753 })

    const wrong = toFormValue(f.officeFields, saved)
    wrong.latitude = '124'
    expect(Object.keys(validateForm(f.officeFields, wrong, OfficeFormSchema).errors)).toContain('latitude')

    const cleared = toFormValue(f.officeFields, saved)
    cleared.latitude = ''
    cleared.longitude = ''
    expect(validateForm(f.officeFields, cleared, OfficeFormSchema).payload).toMatchObject({ latitude: null, longitude: null })
  })

  it('sends emptied optional values of a record, so the saved ones are removed', () => {
    const saved = { id: '1', quote: ml('رأي'), name: ml('اسم'), role: ml('دور'), company: ml(''), rating: null, order: '', placement: [], isPublished: true }
    const testimonial = validateForm(f.testimonialFields, toFormValue(f.testimonialFields, saved), TestimonialFormSchema)
    expect(testimonial.errors).toEqual({})
    expect(testimonial.payload).toMatchObject({ company: null, rating: null, order: 0 })

    const fields = f.serviceFields([])
    const service = fillRequired(fields, toFormValue(fields))
    expect(validateForm(fields, service, ServiceFormSchema).payload).toMatchObject({ highlight: null })
  })

  it('rejects over-long titles by name', () => {
    const value = fillRequired(f.serviceFields([]), toFormValue(f.serviceFields([])))
    value.title = ml('ا'.repeat(1087))
    const { errors } = validateForm(f.serviceFields([]), value, ServiceFormSchema)
    expect(describePath(f.serviceFields([]), 'title.ar')).toBe('Title (Arabic)')
    expect(errors['title.ar']).toBe('Must be 255 characters or fewer')
  })
})

const sections: Record<string, [FieldDef[], Parameters<typeof validateForm>[2]]> = {
  'site-chrome': [f.siteChromeFields, SiteChromeSectionSchema],
  'page-home': [f.homePageFields, HomePageSectionSchema],
  'page-about': [f.aboutPageFields, AboutPageSectionSchema],
  'page-services': [f.servicesPageFields, ServicesPageSectionSchema],
  'page-sectors': [f.sectorsPageFields, SectorsPageSectionSchema],
  'page-articles': [f.articlesPageFields, ArticlesPageSectionSchema],
  'page-careers': [f.careersPageFields, CareersPageSectionSchema],
  'page-contact': [f.contactPageFields, ContactPageSectionSchema],
  'service-shared': [f.serviceSharedFields, ServiceSharedSectionSchema],
  'legal-privacy': [f.legalPageFields, LegalPageSectionSchema],
  'legal-terms': [f.legalPageFields, LegalPageSectionSchema],
  'legal-accessibility': [f.legalPageFields, LegalPageSectionSchema],
}

describe('page editors', () => {
  it.each(Object.keys(sections))('%s: seeded content opens and saves unchanged in meaning', (type) => {
    const [fields, schema] = sections[type]!
    const data = seedPages.find((page) => page.type === type)!.data as FormValue
    const { errors, payload } = validateForm(fields, toFormValue(fields, data), schema)
    expect(errors).toEqual({})
    expect(payload).toMatchObject(data)
  })

  it.each(Object.keys(sections))('%s: a never-saved section can be filled in and saved', (type) => {
    const [fields, schema] = sections[type]!
    const value = fillRequired(fields, toFormValue(fields))
    const fill = (list: FieldDef[], target: FormValue) => {
      for (const field of list) {
        if (field.kind === 'group' && !field.optional) fill(field.fields, fillRequired(field.fields, target[field.name] as FormValue))
      }
    }
    fill(fields, value)
    expect(validateForm(fields, value, schema).errors).toEqual({})
  })
})

describe('content the website shows is editable', () => {
  const button = { label: ml('زر'), href: '/contact', variant: 'primary' }
  const team = {
    eyebrow: ml('حياتنا'),
    title: ml('فريق'),
    body: ml('نص'),
    quote: { text: ml('اقتباس'), name: ml('سارة'), role: ml('مراجعة'), avatar: picture },
    stats: [{ value: '92%', label: ml('البقاء') }, { value: 8, label: ml('قطاعات') }],
    photos: [picture],
  }

  it('careers: the team quote, figures, photos and question card load into the form and save as they were', () => {
    const data = { ...(seedPages.find((p) => p.type === 'page-careers')!.data as FormValue), team, jobSidebarQuestionCard: { title: ml('سؤال'), body: ml('راسلنا'), action: button } }
    expect(f.careersPageFields.map((x) => x.name)).toContain('jobSidebarQuestionCard')
    const teamFields = f.careersPageFields.find((x) => x.name === 'team')
    expect(teamFields?.kind === 'group' && teamFields.fields.map((x) => x.name)).toEqual(expect.arrayContaining(['quote', 'stats', 'photos']))
    const { errors, payload } = validateForm(f.careersPageFields, toFormValue(f.careersPageFields, data), CareersPageSectionSchema)
    expect(errors).toEqual({})
    expect(payload).toMatchObject({ team, jobSidebarQuestionCard: data.jobSidebarQuestionCard })
  })

  it('careers: a team block without a quote or question card saves without them', () => {
    const data = { ...(seedPages.find((p) => p.type === 'page-careers')!.data as FormValue), team: { eyebrow: ml('أ'), title: ml('ب'), body: ml('ج') } }
    const { errors, payload } = validateForm(f.careersPageFields, toFormValue(f.careersPageFields, data), CareersPageSectionSchema)
    expect(errors).toEqual({})
    expect(payload.team).not.toHaveProperty('quote')
    expect(payload).not.toHaveProperty('jobSidebarQuestionCard')
  })
})

describe('legal question card', () => {
  it('can be edited, and is left out when empty', () => {
    const legal = seedPages.find((p) => p.type === 'legal-privacy')!.data as FormValue
    const card = { title: ml('سؤال'), body: ml('راسلنا'), action: { label: ml('تواصل'), href: '/contact', variant: 'primary' } }
    expect(f.legalPageFields.map((x) => x.name)).toContain('questionCard')
    const filled = validateForm(f.legalPageFields, toFormValue(f.legalPageFields, { ...legal, questionCard: card }), LegalPageSectionSchema)
    expect(filled.errors).toEqual({})
    expect(filled.payload).toMatchObject({ questionCard: card })
    expect(validateForm(f.legalPageFields, toFormValue(f.legalPageFields, legal), LegalPageSectionSchema).payload).not.toHaveProperty('questionCard')
  })
})

describe('fee estimator form', () => {
  it.each([
    ['built-in', DEFAULT_ESTIMATOR_CONFIG],
    ['seeded', seedEstimatorConfig],
  ])('opens the %s configuration with a price input for every service and keeps the prices', (_, config) => {
    const data = config as unknown as FormValue
    const fields = estimatorFields(data)
    const { errors, payload } = validateForm(fields, toFormValue(fields, data), EstimatorConfigSchema)
    expect(errors).toEqual({})
    expect(payload).toMatchObject({ pricing: config.pricing })
    const prices = fields.find((field) => field.name === 'pricing')
    const bases = prices?.kind === 'group' ? prices.fields[0] : undefined
    expect(bases?.kind === 'numberMap' ? bases.keys.map((key) => key.value).sort() : []).toEqual(Object.keys(config.pricing.serviceBases).sort())
  })
})

describe('fee estimator with a typed revenue amount', () => {
  it('prices the amount with editable revenue bands', () => {
    const data = {
      ...DEFAULT_ESTIMATOR_CONFIG,
      questions: DEFAULT_ESTIMATOR_CONFIG.questions.map((q) => (q.id === 'revenue' ? { id: 'revenue', title: q.title, type: 'number', options: [] } : q)),
    } as unknown as FormValue
    const fields = estimatorFields(data)
    const prices = fields.find((field) => field.name === 'pricing')
    expect(prices?.kind === 'group' ? prices.fields.map((field) => field.name) : []).toContain('revenueBands')
    expect(validateForm(fields, toFormValue(fields, data), EstimatorConfigSchema).errors).toEqual({})
  })
})

describe('server validation answers', () => {
  it('maps both API formats to fields', () => {
    expect(serverErrors({ response: { data: { errors: [{ field: 'title.ar', message: 'Required' }] } } })).toEqual({ 'title.ar': 'Required' })
    expect(serverErrors({ response: { data: { error: ['slug: Slug is required'] } } })).toEqual({ slug: 'Slug is required' })
    expect(serverErrors(new Error('network'))).toEqual({})
  })
})
