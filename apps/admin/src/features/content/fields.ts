/**
 * Every content form of the CPA site, field by field, matching the shared zod schemas the API validates against.
 * Maximum lengths mirror the database columns.
 */
import type { FieldDef, ImageFieldDef, MlField, NumberField, Option, TextField } from '@/components/cms/form'

const ml = (name: string, label: string, extra: Omit<Partial<MlField>, 'kind'> = {}): FieldDef => ({
  kind: 'ml',
  name,
  label,
  maxLength: extra.multiline ? 5000 : 255,
  ...extra,
})
const title = (name = 'title', label = 'Title'): FieldDef => ml(name, label, { required: true })
const long = (name: string, label: string, extra: Omit<Partial<MlField>, 'kind'> = {}): FieldDef =>
  ml(name, label, { multiline: true, ...extra })
const text = (name: string, label: string, extra: Omit<Partial<TextField>, 'kind'> = {}): FieldDef => ({
  kind: 'text',
  name,
  label,
  maxLength: 255,
  ...extra,
})
const number = (name: string, label: string, extra: Omit<Partial<NumberField>, 'kind'> = {}): FieldDef => ({
  kind: 'number',
  name,
  label,
  ...extra,
})
const toggle = (name: string, label: string, initial = false, help?: string): FieldDef => ({ kind: 'switch', name, label, initial, help })
const image = (name: string, label: string, extra: Omit<Partial<ImageFieldDef>, 'kind'> = {}): FieldDef => ({
  kind: 'image',
  name,
  label,
  ...extra,
})
const group = (name: string, label: string, fields: FieldDef[], optional = false, nullable = false): FieldDef => ({
  kind: 'group',
  name,
  label,
  fields,
  optional,
  nullable,
})
const list = (name: string, label: string, fields: FieldDef[]): FieldDef => ({ kind: 'list', name, label, fields })

const slug = (help = 'Used in the page address: lowercase letters, numbers and hyphens.') =>
  text('slug', 'Slug', { required: true, maxLength: 190, help, placeholder: 'external-audit' })
const order = () => number('order', 'Order (smaller shows first)', { help: 'Leave empty or 0 to keep the default order.', whenEmpty: 0 })

const BUTTON_STYLES: Option[] = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'outline-light', label: 'Outline (on dark)' },
  { value: 'link', label: 'Text link' },
]

/** A button or link whose label is bilingual in the stored data. */
const linkFields: FieldDef[] = [
  ml('label', 'Button label', { required: true }),
  text('href', 'Link', { required: true, maxLength: 1000, pdfUpload: true, help: 'A site path such as /contact, without the language. Type #quote to open the "get a quote" popup, or upload a PDF to offer as a download.' }),
  { kind: 'select', name: 'variant', label: 'Style', options: BUTTON_STYLES, emptyLabel: undefined, initial: 'primary' },
]

export const ICONS: Option[] = [
  'award', 'briefcase', 'calendar', 'check', 'clock', 'file', 'globe-check', 'graduation', 'help', 'hexagon-dot', 'link', 'location',
  'mail', 'message', 'people', 'phone', 'scan', 'search', 'settings', 'star', 'trend',
].map((value) => ({ value, label: value }))

const icon = (): FieldDef => ({ kind: 'select', name: 'icon', label: 'Icon', options: ICONS, initial: 'award' })
/** For services and sectors, where having no icon is fine and saving must not invent one. */
const optionalIcon = (): FieldDef => ({ kind: 'select', name: 'icon', label: 'Icon', options: ICONS, emptyLabel: 'No icon' })

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------
export const authorFields: FieldDef[] = [
  title('name', 'Author name'),
  ml('role', 'Job title'),
  long('bio', 'Biography'),
  image('avatar', 'Photo', { nullable: true }),
  order(),
]

export const articleCategoryFields: FieldDef[] = [
  slug(),
  title('name', 'Category name'),
  order(),
  toggle('isCaseStory', 'Case stories category', false, 'Articles in it appear as case stories on the Sectors page.'),
]

export const jobDepartmentFields: FieldDef[] = [slug(), title('name', 'Department name'), order()]

export const officeFields: FieldDef[] = [
  title('city', 'City'),
  long('address', 'Address', { required: true }),
  text('mapUrl', 'Map link', { help: 'Full https:// address of the location on a map.', maxLength: 500 }),
  number('mapX', 'Map pin: distance from the left (%)', { min: 0, max: 100, whenEmpty: null }),
  number('mapY', 'Map pin: distance from the top (%)', { min: 0, max: 100, whenEmpty: null }),
  // ADM-16: used in the site's structured data (search engines' map of the office). Empty = not published.
  number('latitude', 'Latitude', {
    min: -90,
    max: 90,
    whenEmpty: null,
    help: 'Decimal degrees, e.g. 24.7136 for Riyadh. On Google Maps: right-click the office, click the numbers to copy them (latitude first).',
  }),
  number('longitude', 'Longitude', { min: -180, max: 180, whenEmpty: null, help: 'Decimal degrees, e.g. 46.6753 for Riyadh.' }),
  image('image', 'Photo', { nullable: true }),
  toggle('isHeadquarters', 'Head office'),
  order(),
  toggle('isPublished', 'Published', true),
]

export const faqFields = (services: Option[]): FieldDef[] => [
  title('question', 'Question'),
  long('answer', 'Answer', { required: true }),
  {
    kind: 'select',
    name: 'scope',
    label: 'Shown on',
    required: true,
    initial: 'global',
    options: [
      { value: 'global', label: 'General' },
      { value: 'contact', label: 'Contact page' },
      { value: 'service', label: 'One service page' },
    ],
  },
  { kind: 'select', name: 'serviceId', label: 'Service', options: services, emptyLabel: 'None', help: 'Needed when shown on one service page.' },
  order(),
  toggle('isPublished', 'Published', true),
]

export const testimonialFields: FieldDef[] = [
  long('quote', 'Quote', { required: true }),
  title('name', 'Person'),
  ml('role', 'Role'),
  ml('company', 'Company', { optional: true, nullable: true }),
  number('rating', 'Rating (1 to 5)', { min: 1, max: 5, whenEmpty: null }),
  image('avatar', 'Photo', { nullable: true }),
  {
    kind: 'multiselect',
    name: 'placement',
    label: 'Pages (none selected shows it everywhere)',
    options: ['home', 'about', 'services', 'sectors', 'articles'].map((value) => ({ value, label: value })),
  },
  order(),
  toggle('isPublished', 'Published', true),
]

export const clientLogoFields: FieldDef[] = [
  text('name', 'Client name', { required: true }),
  image('logo', 'Logo', { required: true }),
  text('url', 'Website', { help: 'Optional, full https:// address.', maxLength: 500 }),
  number('row', 'Logo row (1 or 2)', { min: 1, max: 2, whenEmpty: 1 }),
  order(),
  toggle('isPublished', 'Published', true),
]

export const credentialFields: FieldDef[] = [
  title('name', 'Credential name'),
  image('logo', 'Logo', { required: true }),
  text('url', 'Website', { help: 'Optional, full https:// address.', maxLength: 500 }),
  order(),
  toggle('isPublished', 'Published', true),
]

const seoFields: FieldDef[] = [
  ml('metaTitle', 'Search title'),
  long('metaDescription', 'Search description', { maxLength: 500 }),
  ml('keywords', 'Keywords'),
  toggle('noindex', 'Hide from search engines'),
]

const titledBlock = (bodyRequired = false): FieldDef[] => [title(), long('body', 'Text', { required: bodyRequired })]

export const serviceFields = (sectors: Option[]): FieldDef[] => [
  slug(),
  title(),
  long('summary', 'Summary', { required: true }),
  { kind: 'multiselect', name: 'sectorIds', label: 'Sectors this service is offered to', options: sectors },
  long('heroSubtitle', 'Subtitle under the title', { maxLength: 500 }),
  long('statement', 'Value statement'),
  long('audience', 'Who it is for'),
  long('whyUs', 'Why choose us'),
  image('image', 'Card image', { nullable: true }),
  image('heroImage', 'Page header image', { nullable: true }),
  optionalIcon(),
  group('highlight', 'Highlight figure', [ml('label', 'Label'), ml('value', 'Value'), ml('note', 'Note', { optional: true })], true, true),
  list('methodology', 'Methodology steps', titledBlock()),
  list('deliverables', 'Deliverables', [title(), long('body', 'Text', { optional: true })]),
  ...seoFields,
  image('ogImage', 'Social sharing image', { nullable: true, help: '1200×630. If empty, the automatic brand image is used.' }),
  order(),
  toggle('isPublished', 'Published'),
]

export const sectorFields = (services: Option[]): FieldDef[] => [
  slug(),
  title(),
  long('summary', 'Summary', { required: true }),
  { kind: 'multiselect', name: 'serviceIds', label: 'Related services', options: services },
  optionalIcon(),
  toggle('featured', 'Featured band on the Sectors page'),
  ml('bandTitle', 'Band title'),
  long('bandBody', 'Band text'),
  ml('bandCtaLabel', 'Band button label', { maxLength: 100 }),
  image('bandImage', 'Band image', { nullable: true }),
  order(),
  toggle('isPublished', 'Published'),
]

// ---------------------------------------------------------------------------
// Page sections (validated by `SECTION_REGISTRY` in the API)
// ---------------------------------------------------------------------------
const sectionImage = (name = 'image', label = 'Image') => image(name, label)
/** A unit is one text while there is no separate English one ("+"), or one per language ("سنوات" / "years"). */
const unit = (name: string, label: string) => ml(name, label, { optional: true, plainWhenSingle: true, maxLength: 40 })
const statFields: FieldDef[] = [{ kind: 'scalar', name: 'value', label: 'Number', required: true }, unit('prefix', 'Before the number'), unit('suffix', 'After the number'), ml('label', 'Caption')]
const pageHero = (): FieldDef => group('hero', 'Page header', [title(), long('subtitle', 'Subtitle', { optional: true }), sectionImage()])
const eyebrowTitle = (): FieldDef[] => [ml('eyebrow', 'Small heading'), title()]
const optionalAction = (name = 'action', label = 'Button') => group(name, label, linkFields, true)
const quoteBlock = (name = 'partnerQuote', label = 'Partner quote band', optional = true) =>
  group(name, label, [ml('title', 'Title'), long('body', 'Text'), optionalAction(), sectionImage()], optional)

const buttonCard = (name: string, label: string, optional = false) =>
  group(name, label, [title(), long('body', 'Text'), group('action', 'Button', linkFields)], optional)

export const homePageFields: FieldDef[] = [
  group('hero', 'Header', [
    title(),
    ml('accent', 'Highlighted words after the title', { optional: true }),
    long('body', 'Text'),
    list('actions', 'Buttons', linkFields),
    sectionImage(),
  ]),
  group('gap', 'Introduction', [ml('eyebrow', 'Small heading'), long('statement', 'Statement'), long('body', 'Text'), { kind: 'list', name: 'images', label: 'Images', item: 'image' }]),
  group('services', 'Services block', [
    ...eyebrowTitle(),
    ml('accent', 'Highlighted words', { optional: true }),
    long('intro', 'Introduction'),
    ml('ctaLabel', 'Card link label'),
    {
      kind: 'select',
      name: 'ctaTarget',
      label: 'Card link opens',
      initial: 'service',
      options: [
        { value: 'service', label: 'The service page' },
        { value: 'quote', label: 'The "get a quote" popup, with the service chosen' },
      ],
    },
    group('highlight', 'Figure card on the service photo', [ml('label', 'Caption', { required: true }), ml('value', 'Figure', { required: true }), ml('note', 'Note', { optional: true })], true),
  ]),
  group('reasons', 'Why choose us', [
    title(),
    long('description', 'Description'),
    optionalAction(),
    list('pillars', 'Reasons', [icon(), ...titledBlock()]),
    sectionImage(),
    list('stats', 'Figures', statFields),
  ]),
  group('credentials', 'Credentials block', [title(), long('description', 'Description', { optional: true })]),
  group('process', 'How we work', [...eyebrowTitle(), ml('accent', 'Highlighted words', { optional: true }), long('description', 'Description'), list('steps', 'Steps', titledBlock())]),
  quoteBlock('partnerQuote', 'Partner quote band', false),
  group('newsBlock', 'Latest articles block', [...eyebrowTitle(), optionalAction()]),
  group('estimatorBlock', 'Fee estimator block', titledBlock()),
]

export const aboutPageFields: FieldDef[] = [
  pageHero(),
  long('statement', 'Opening statement', { required: true }),
  long('licenceBody', 'Licence paragraph'),
  optionalAction(),
  group(
    'signatoryBlock',
    'Managing partner',
    [ml('eyebrow', 'Small heading'), ml('title', 'Name or heading'), ml('accent', 'Highlighted words', { optional: true }), { kind: 'list', name: 'paragraphs', label: 'Paragraphs', item: 'ml', multiline: true }, optionalAction(), sectionImage(), ml('caption', 'Photo caption', { optional: true })],
    true,
  ),
  group('commitments', 'Commitments', [title(), long('subtitle', 'Subtitle', { optional: true }), list('items', 'Commitments', titledBlock())]),
  ml('officesTitle', 'Offices heading'),
  quoteBlock(),
]

export const contactPageFields: FieldDef[] = [
  pageHero(),
  group('intro', 'Introduction', [...eyebrowTitle(), long('body', 'Text')]),
  group('form', 'Contact form', [title(), long('subtitle', 'Text above the form'), ml('successTitle', 'Confirmation title'), long('successBody', 'Confirmation message')]),
  group('offices', 'Offices block', [...eyebrowTitle(), sectionImage('mapImage', 'Map picture')], true),
  group('faq', 'Questions block', eyebrowTitle()),
]

export const servicesPageFields: FieldDef[] = [pageHero(), long('statement', 'Opening statement'), quoteBlock()]

/** What appears on every service page: the questions heading and the two cards under the questions. */
export const serviceSharedFields: FieldDef[] = [
  ml('faqTitle', 'Questions heading', { required: true }),
  ml('notSureTitle', 'Heading above the two cards', { required: true }),
  group('ctaCards', 'Cards', [buttonCard('expert', 'Talk to an expert card'), buttonCard('faq', 'Questions card')]),
]

export const sectorsPageFields: FieldDef[] = [
  pageHero(),
  long('statement', 'Opening statement'),
  ml('indexTitle', 'List heading'),
  long('indexDescription', 'List description'),
  group('caseStories', 'Case stories', [...eyebrowTitle(), optionalAction()]),
]

export const articlesPageFields: FieldDef[] = [pageHero(), ml('featuredTitle', 'Featured heading'), ml('listEyebrow', 'Small heading above the list'), ml('listTitle', 'List heading')]

export const careersPageFields: FieldDef[] = [
  pageHero(),
  group('perks', 'Benefits', [...eyebrowTitle(), list('items', 'Benefits', [icon(), ...titledBlock()])]),
  group(
    'team',
    'Team block',
    [
      ...eyebrowTitle(),
      ml('accent', 'Highlighted words', { optional: true }),
      long('body', 'Text'),
      sectionImage(),
      group('quote', 'Employee quote', [long('text', 'Quote', { required: true }), title('name', 'Name'), ml('role', 'Role'), image('avatar', 'Photo')], true),
      list('stats', 'Figures', statFields),
      { kind: 'list', name: 'photos', label: 'Photos under the team block', item: 'image' },
    ],
    true,
  ),
  ml('jobsEyebrow', 'Small heading above the jobs'),
  ml('jobsTitle', 'Jobs heading'),
  group('hiringSteps', 'Hiring steps', [...eyebrowTitle(), list('steps', 'Steps', titledBlock())]),
  buttonCard('jobSidebarQuestionCard', 'Question card on job pages', true),
]

export const legalPageFields: FieldDef[] = [
  text('version', 'Version', { required: true }),
  text('updatedAt', 'Last updated', { optional: true, inputType: 'date' }),
  pageHero(),
  { kind: 'list', name: 'summary', label: 'Summary points', item: 'ml', multiline: true },
  list('sections', 'Sections', [text('id', 'Anchor id', { required: true, help: 'Lowercase, e.g. data-we-collect.' }), title(), long('body', 'Text (simple HTML such as <p> and <ul> is allowed)', { maxLength: 20000 })]),
  group(
    'pdfUrl',
    'Download PDF (optional)',
    ['ar', 'en'].map((lang): FieldDef => text(lang, lang === 'ar' ? 'Arabic file' : 'English file (the Arabic one is offered when empty)', { maxLength: 1000, pdfUpload: true })),
    true,
  ),
  buttonCard('questionCard', 'Question card beside the text', true),
]

const chromeLink: FieldDef[] = [ml('label', 'Label', { required: true }), text('href', 'Link', { required: true, help: 'A site path such as /about, without the language.' })]
const contactType: FieldDef = {
  kind: 'select',
  name: 'type',
  label: 'Type',
  required: true,
  initial: 'phone',
  options: ['phone', 'email', 'whatsapp', 'hours'].map((value) => ({ value, label: value })),
}

export const siteChromeFields: FieldDef[] = [
  group('utility', 'Top bar', [
    ml('license', 'Licence text', { required: true }),
    ml('network', 'Network membership text'),
    ml('city', 'City text'),
    group('phone', 'Phone', [ml('label', 'Label'), text('value', 'Number', { required: true })]),
  ]),
  list('nav', 'Header menu', chromeLink),
  group('headerCta', 'Header button', chromeLink),
  group('footer', 'Footer', [
    long('description', 'Description'),
    ml('wordmark', 'Large firm name', { optional: true }),
    ml('copyright', 'Copyright line'),
    { kind: 'list', name: 'registry', label: 'Registration numbers', item: 'ml', plainWhenSingle: true },
    list('socials', 'Social links', [
      { kind: 'select', name: 'network', label: 'Network', required: true, initial: 'linkedin', options: ['linkedin', 'x', 'instagram', 'whatsapp'].map((value) => ({ value, label: value })) },
      text('href', 'Link', { required: true, maxLength: 500 }),
      ml('label', 'Accessible name', { required: true }),
    ]),
    list('contacts', 'Contact details', [
      contactType,
      ml('label', 'Label'),
      ml('value', 'Value', { required: true, plainWhenSingle: true, help: 'Number or address in the Arabic box; fill English only if it reads differently (opening hours).' }),
      text('href', 'Link', { optional: true, maxLength: 500 }),
    ]),
  ]),
]

export const notificationFields = (services: Option[]): FieldDef[] => [
  text('defaultInbox', 'Inbox for inquiries', { required: true, help: 'Quote requests and contact messages go here unless the service below has its own recipients.' }),
  group(
    'serviceRecipients',
    'Recipients per service',
    services.map((service): FieldDef => ({ kind: 'list', name: service.value, label: service.label, item: 'text', help: 'Email addresses. Leave empty to use the inbox above.' })),
  ),
  text('careersInbox', 'Inbox for job applications', { required: true }),
  number('retentionMonths', 'Keep job applications for (months)', { required: true, min: 1 }),
]

export const spamFields: FieldDef[] = [
  toggle('turnstileEnabled', 'Cloudflare Turnstile check on forms', false, 'Needs the site key below and TURNSTILE_SECRET on the API server. Until both are set, forms are not checked.'),
  text('turnstileSiteKey', 'Turnstile site key', { optional: true }),
  number('minFillSeconds', 'Shortest time to fill a form (seconds)', { required: true, min: 0, max: 60, help: 'Faster submissions are treated as automated and ignored.' }),
]
