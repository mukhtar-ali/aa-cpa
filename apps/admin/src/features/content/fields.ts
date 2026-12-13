/**
 * Every content form of the CPA site, field by field, matching the shared zod schemas the API validates against.
 * Maximum lengths mirror the database columns.
 */
import { tr, trAny } from '@/i18n/tr'
import type { FieldDef, ImageFieldDef, MlField, NumberField, Option, TextField } from '@/components/cms/form'

const ml = (name: string, label: string, extra: Omit<Partial<MlField>, 'kind'> = {}): FieldDef => ({
  kind: 'ml',
  name,
  label,
  maxLength: extra.multiline ? 5000 : 255,
  ...extra,
})
const title = (name = 'title', label = tr('Title')): FieldDef => ml(name, label, { required: true })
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

const slug = (help = tr('Used in the page address: lowercase letters, numbers and hyphens.')) =>
  text('slug', tr('Slug'), { required: true, maxLength: 190, help, placeholder: 'external-audit' })
const order = () => number('order', tr('Order (smaller shows first)'), { help: tr('Leave empty or 0 to keep the default order.'), whenEmpty: 0 })

const BUTTON_STYLES: Option[] = [
  { value: 'primary', label: tr('Primary') },
  { value: 'secondary', label: tr('Secondary') },
  { value: 'outline-light', label: tr('Outline (on dark)') },
  { value: 'link', label: tr('Text link') },
]

/** A button or link whose label is bilingual in the stored data. */
const linkFields: FieldDef[] = [
  ml('label', tr('Button label'), { required: true }),
  text('href', tr('Link'), { required: true, maxLength: 1000, pdfUpload: true, help: tr('A site path such as /contact, without the language. Type #quote to open the "get a quote" popup, or upload a PDF to offer as a download.') }),
  { kind: 'select', name: 'variant', label: tr('Style'), options: BUTTON_STYLES, emptyLabel: undefined, initial: 'primary' },
]

export const ICONS: Option[] = [
  'award', 'briefcase', 'calendar', 'check', 'clock', 'file', 'globe-check', 'graduation', 'help', 'hexagon-dot', 'link', 'location',
  'mail', 'message', 'people', 'phone', 'scan', 'search', 'settings', 'star', 'trend',
].map((value) => ({ value, label: trAny(value) }))

const icon = (): FieldDef => ({ kind: 'select', name: 'icon', label: tr('Icon'), options: ICONS, initial: 'award' })
/** For services and sectors, where having no icon is fine and saving must not invent one. */
const optionalIcon = (): FieldDef => ({ kind: 'select', name: 'icon', label: tr('Icon'), options: ICONS, emptyLabel: tr('No icon') })

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------
export const authorFields: FieldDef[] = [
  title('name', tr('Author name')),
  ml('role', tr('Job title')),
  long('bio', tr('Biography')),
  image('avatar', tr('Photo'), { nullable: true }),
  order(),
]

export const articleCategoryFields: FieldDef[] = [
  slug(),
  title('name', tr('Category name')),
  order(),
  toggle('isCaseStory', tr('Case stories category'), false, tr('Articles in it appear as case stories on the Sectors page.')),
]

export const jobDepartmentFields: FieldDef[] = [slug(), title('name', tr('Department name')), order()]

export const officeFields: FieldDef[] = [
  title('city', tr('City')),
  long('address', tr('Address'), { required: true }),
  text('mapUrl', tr('Map link'), { help: tr('Full https:// address of the location on a map.'), maxLength: 500 }),
  number('mapX', tr('Map pin: distance from the left (%)'), { min: 0, max: 100, whenEmpty: null }),
  number('mapY', tr('Map pin: distance from the top (%)'), { min: 0, max: 100, whenEmpty: null }),
  // ADM-16: used in the site's structured data (search engines' map of the office). Empty = not published.
  number('latitude', tr('Latitude'), {
    min: -90,
    max: 90,
    whenEmpty: null,
    help: tr('Decimal degrees, e.g. 24.7136 for Riyadh. On Google Maps: right-click the office, click the numbers to copy them (latitude first).'),
  }),
  number('longitude', tr('Longitude'), { min: -180, max: 180, whenEmpty: null, help: tr('Decimal degrees, e.g. 46.6753 for Riyadh.') }),
  image('image', tr('Photo'), { nullable: true }),
  toggle('isHeadquarters', tr('Head office')),
  order(),
  toggle('isPublished', tr('Published'), true),
]

export const faqFields = (services: Option[]): FieldDef[] => [
  title('question', tr('Question')),
  long('answer', tr('Answer'), { required: true }),
  {
    kind: 'select',
    name: 'scope',
    label: tr('Shown on'),
    required: true,
    initial: 'global',
    options: [
      { value: 'global', label: tr('General') },
      { value: 'contact', label: tr('Contact page') },
      { value: 'service', label: tr('One service page') },
    ],
  },
  { kind: 'select', name: 'serviceId', label: tr('Service'), options: services, emptyLabel: tr('None'), help: tr('Needed when shown on one service page.') },
  order(),
  toggle('isPublished', tr('Published'), true),
]

export const testimonialFields: FieldDef[] = [
  long('quote', tr('Quote'), { required: true }),
  title('name', tr('Person')),
  ml('role', tr('Role')),
  ml('company', tr('Company'), { optional: true, nullable: true }),
  number('rating', tr('Rating (1 to 5)'), { min: 1, max: 5, whenEmpty: null }),
  image('avatar', tr('Photo'), { nullable: true }),
  {
    kind: 'multiselect',
    name: 'placement',
    label: tr('Pages (none selected shows it everywhere)'),
    options: [
      { value: 'home', label: tr('Home page') },
      { value: 'about', label: tr('About page') },
      { value: 'services', label: tr('Services') },
      { value: 'sectors', label: tr('Sectors') },
      { value: 'articles', label: tr('Articles') },
    ],
  },
  order(),
  toggle('isPublished', tr('Published'), true),
]

export const clientLogoFields: FieldDef[] = [
  text('name', tr('Client name'), { required: true }),
  image('logo', tr('Logo'), { required: true }),
  text('url', tr('Website'), { help: tr('Optional, full https:// address.'), maxLength: 500 }),
  number('row', tr('Logo row (1 or 2)'), { min: 1, max: 2, whenEmpty: 1 }),
  order(),
  toggle('isPublished', tr('Published'), true),
]

export const credentialFields: FieldDef[] = [
  title('name', tr('Credential name')),
  image('logo', tr('Logo'), { required: true }),
  text('url', tr('Website'), { help: tr('Optional, full https:// address.'), maxLength: 500 }),
  order(),
  toggle('isPublished', tr('Published'), true),
]

const seoFields: FieldDef[] = [
  ml('metaTitle', tr('Search title')),
  long('metaDescription', tr('Search description'), { maxLength: 500 }),
  ml('keywords', tr('Keywords')),
  toggle('noindex', tr('Hide from search engines')),
]

const titledBlock = (bodyRequired = false): FieldDef[] => [title(), long('body', tr('Text'), { required: bodyRequired })]

export const serviceFields = (sectors: Option[]): FieldDef[] => [
  slug(),
  title(),
  long('summary', tr('Summary'), { required: true }),
  { kind: 'multiselect', name: 'sectorIds', label: tr('Sectors this service is offered to'), options: sectors },
  long('heroSubtitle', tr('Subtitle under the title'), { maxLength: 500 }),
  long('statement', tr('Value statement')),
  long('audience', tr('Who it is for')),
  long('whyUs', tr('Why choose us')),
  image('image', tr('Card image'), { nullable: true }),
  image('heroImage', tr('Page header image'), { nullable: true }),
  optionalIcon(),
  group('highlight', tr('Highlight figure'), [ml('label', tr('Label')), ml('value', tr('Value')), ml('note', tr('Note'), { optional: true })], true, true),
  list('methodology', tr('Methodology steps'), titledBlock()),
  list('deliverables', tr('Deliverables'), [title(), long('body', tr('Text'), { optional: true })]),
  ...seoFields,
  image('ogImage', tr('Social sharing image'), { nullable: true, help: tr('1200×630. If empty, the automatic brand image is used.') }),
  order(),
  toggle('isPublished', tr('Published')),
]

export const sectorFields = (services: Option[]): FieldDef[] => [
  slug(),
  title(),
  long('summary', tr('Summary'), { required: true }),
  { kind: 'multiselect', name: 'serviceIds', label: tr('Related services'), options: services },
  optionalIcon(),
  toggle('featured', tr('Featured band on the Sectors page')),
  ml('bandTitle', tr('Band title')),
  long('bandBody', tr('Band text')),
  ml('bandCtaLabel', tr('Band button label'), { maxLength: 100 }),
  image('bandImage', tr('Band image'), { nullable: true }),
  order(),
  toggle('isPublished', tr('Published')),
]

// ---------------------------------------------------------------------------
// Page sections (validated by `SECTION_REGISTRY` in the API)
// ---------------------------------------------------------------------------
const sectionImage = (name = 'image', label = tr('Image')) => image(name, label)
/** A unit is one text while there is no separate English one ("+"), or one per language ("سنوات" / "years"). */
const unit = (name: string, label: string) => ml(name, label, { optional: true, plainWhenSingle: true, maxLength: 40 })
const statFields: FieldDef[] = [{ kind: 'scalar', name: 'value', label: tr('Number'), required: true }, unit('prefix', tr('Before the number')), unit('suffix', tr('After the number')), ml('label', tr('Caption'))]
const pageHero = (): FieldDef => group('hero', tr('Page header'), [title(), long('subtitle', tr('Subtitle'), { optional: true }), sectionImage()])
const eyebrowTitle = (): FieldDef[] => [ml('eyebrow', tr('Small heading')), title()]
const optionalAction = (name = 'action', label = tr('Button')) => group(name, label, linkFields, true)
const quoteBlock = (name = 'partnerQuote', label = tr('Partner quote band'), optional = true) =>
  group(name, label, [ml('title', tr('Title')), long('body', tr('Text')), optionalAction(), sectionImage()], optional)

const buttonCard = (name: string, label: string, optional = false) =>
  group(name, label, [title(), long('body', tr('Text')), group('action', tr('Button'), linkFields)], optional)

export const homePageFields: FieldDef[] = [
  group('hero', tr('Header'), [
    title(),
    ml('accent', tr('Highlighted words after the title'), { optional: true }),
    long('body', tr('Text')),
    list('actions', tr('Buttons'), linkFields),
    sectionImage(),
  ]),
  group('gap', tr('Introduction'), [ml('eyebrow', tr('Small heading')), long('statement', tr('Statement')), long('body', tr('Text')), { kind: 'list', name: 'images', label: tr('Images'), item: 'image' }]),
  group('services', tr('Services block'), [
    ...eyebrowTitle(),
    ml('accent', tr('Highlighted words'), { optional: true }),
    long('intro', tr('Introduction')),
    ml('ctaLabel', tr('Card link label')),
    {
      kind: 'select',
      name: 'ctaTarget',
      label: tr('Card link opens'),
      initial: 'service',
      options: [
        { value: 'service', label: tr('The service page') },
        { value: 'quote', label: tr('The "get a quote" popup, with the service chosen') },
      ],
    },
    group('highlight', tr('Figure card on the service photo'), [ml('label', tr('Caption'), { required: true }), ml('value', tr('Figure'), { required: true }), ml('note', tr('Note'), { optional: true })], true),
  ]),
  group('reasons', tr('Why choose us'), [
    title(),
    long('description', tr('Description')),
    optionalAction(),
    list('pillars', tr('Reasons'), [icon(), ...titledBlock()]),
    sectionImage(),
    list('stats', tr('Figures'), statFields),
  ]),
  group('credentials', tr('Credentials block'), [title(), long('description', tr('Description'), { optional: true })]),
  group('process', tr('How we work'), [...eyebrowTitle(), ml('accent', tr('Highlighted words'), { optional: true }), long('description', tr('Description')), list('steps', tr('Steps'), titledBlock())]),
  quoteBlock('partnerQuote', tr('Partner quote band'), false),
  group('newsBlock', tr('Latest articles block'), [...eyebrowTitle(), optionalAction()]),
  group('estimatorBlock', tr('Fee estimator block'), titledBlock()),
]

export const aboutPageFields: FieldDef[] = [
  pageHero(),
  long('statement', tr('Opening statement'), { required: true }),
  long('licenceBody', tr('Licence paragraph')),
  optionalAction(),
  group(
    'signatoryBlock',
    tr('Managing partner'),
    [ml('eyebrow', tr('Small heading')), ml('title', tr('Name or heading')), ml('accent', tr('Highlighted words'), { optional: true }), { kind: 'list', name: 'paragraphs', label: tr('Paragraphs'), item: 'ml', multiline: true }, optionalAction(), sectionImage(), ml('caption', tr('Photo caption'), { optional: true })],
    true,
  ),
  group('commitments', tr('Commitments'), [title(), long('subtitle', tr('Subtitle'), { optional: true }), list('items', tr('Commitments'), titledBlock())]),
  ml('officesTitle', tr('Offices heading')),
  quoteBlock(),
]

export const contactPageFields: FieldDef[] = [
  pageHero(),
  group('intro', tr('Introduction'), [...eyebrowTitle(), long('body', tr('Text'))]),
  group('form', tr('Contact form'), [title(), long('subtitle', tr('Text above the form')), ml('successTitle', tr('Confirmation title')), long('successBody', tr('Confirmation message'))]),
  group('offices', tr('Offices block'), [...eyebrowTitle(), sectionImage('mapImage', tr('Map picture'))], true),
  group('faq', tr('Questions block'), eyebrowTitle()),
]

export const servicesPageFields: FieldDef[] = [pageHero(), long('statement', tr('Opening statement')), quoteBlock()]

/** What appears on every service page: the questions heading and the two cards under the questions. */
export const serviceSharedFields: FieldDef[] = [
  ml('faqTitle', tr('Questions heading'), { required: true }),
  ml('notSureTitle', tr('Heading above the two cards'), { required: true }),
  group('ctaCards', tr('Cards'), [buttonCard('expert', tr('Talk to an expert card')), buttonCard('faq', tr('Questions card'))]),
]

export const sectorsPageFields: FieldDef[] = [
  pageHero(),
  long('statement', tr('Opening statement')),
  ml('indexTitle', tr('List heading')),
  long('indexDescription', tr('List description')),
  group('caseStories', tr('Case stories'), [...eyebrowTitle(), optionalAction()]),
]

export const articlesPageFields: FieldDef[] = [pageHero(), ml('featuredTitle', tr('Featured heading')), ml('listEyebrow', tr('Small heading above the list')), ml('listTitle', tr('List heading'))]

export const careersPageFields: FieldDef[] = [
  pageHero(),
  group('perks', tr('Benefits'), [...eyebrowTitle(), list('items', tr('Benefits'), [icon(), ...titledBlock()])]),
  group(
    'team',
    tr('Team block'),
    [
      ...eyebrowTitle(),
      ml('accent', tr('Highlighted words'), { optional: true }),
      long('body', tr('Text')),
      sectionImage(),
      group('quote', tr('Employee quote'), [long('text', tr('Quote'), { required: true }), title('name', tr('Name')), ml('role', tr('Role')), image('avatar', tr('Photo'))], true),
      list('stats', tr('Figures'), statFields),
      { kind: 'list', name: 'photos', label: tr('Photos under the team block'), item: 'image' },
    ],
    true,
  ),
  ml('jobsEyebrow', tr('Small heading above the jobs')),
  ml('jobsTitle', tr('Jobs heading')),
  group('hiringSteps', tr('Hiring steps'), [...eyebrowTitle(), list('steps', tr('Steps'), titledBlock())]),
  buttonCard('jobSidebarQuestionCard', tr('Question card on job pages'), true),
]

export const legalPageFields: FieldDef[] = [
  text('version', tr('Version'), { required: true }),
  text('updatedAt', tr('Last updated'), { optional: true, inputType: 'date' }),
  pageHero(),
  { kind: 'list', name: 'summary', label: tr('Summary points'), item: 'ml', multiline: true },
  list('sections', tr('Sections'), [text('id', tr('Anchor id'), { required: true, help: tr('Lowercase, e.g. data-we-collect.') }), title(), long('body', tr('Text (simple HTML such as <p> and <ul> is allowed)'), { maxLength: 20000 })]),
  group(
    'pdfUrl',
    tr('Download PDF (optional)'),
    ['ar', 'en'].map((lang): FieldDef => text(lang, lang === 'ar' ? tr('Arabic file') : tr('English file (the Arabic one is offered when empty)'), { maxLength: 1000, pdfUpload: true })),
    true,
  ),
  buttonCard('questionCard', tr('Question card beside the text'), true),
]

const chromeLink: FieldDef[] = [ml('label', tr('Label'), { required: true }), text('href', tr('Link'), { required: true, help: tr('A site path such as /about, without the language.') })]
const contactType: FieldDef = {
  kind: 'select',
  name: 'type',
  label: tr('Type'),
  required: true,
  initial: 'phone',
  options: [
    { value: 'phone', label: tr('Phone') },
    { value: 'email', label: tr('Email') },
    { value: 'whatsapp', label: tr('WhatsApp') },
    { value: 'hours', label: tr('Opening hours') },
  ],
}

export const siteChromeFields: FieldDef[] = [
  group('utility', tr('Top bar'), [
    ml('license', tr('Licence text'), { required: true }),
    ml('network', tr('Network membership text')),
    ml('city', tr('City text')),
    group('phone', tr('Phone'), [ml('label', tr('Label')), text('value', tr('Number'), { required: true })]),
  ]),
  list('nav', tr('Header menu'), chromeLink),
  group('headerCta', tr('Header button'), chromeLink),
  group('footer', tr('Footer'), [
    long('description', tr('Description')),
    ml('wordmark', tr('Large firm name'), { optional: true }),
    ml('copyright', tr('Copyright line')),
    { kind: 'list', name: 'registry', label: tr('Registration numbers'), item: 'ml', plainWhenSingle: true },
    list('socials', tr('Social links'), [
      { kind: 'select', name: 'network', label: tr('Network'), required: true, initial: 'linkedin', options: [{ value: 'linkedin', label: tr('LinkedIn') }, { value: 'x', label: tr('X') }, { value: 'instagram', label: tr('Instagram') }, { value: 'whatsapp', label: tr('WhatsApp') }] },
      text('href', tr('Link'), { required: true, maxLength: 500 }),
      ml('label', tr('Accessible name'), { required: true }),
    ]),
    list('contacts', tr('Contact details'), [
      contactType,
      ml('label', tr('Label')),
      ml('value', tr('Value'), { required: true, plainWhenSingle: true, help: tr('Number or address in the Arabic box; fill English only if it reads differently (opening hours).') }),
      text('href', tr('Link'), { optional: true, maxLength: 500 }),
    ]),
  ]),
]

export const notificationFields = (services: Option[]): FieldDef[] => [
  text('defaultInbox', tr('Inbox for inquiries'), { required: true, help: tr('Quote requests and contact messages go here unless the service below has its own recipients.') }),
  group(
    'serviceRecipients',
    tr('Recipients per service'),
    services.map((service): FieldDef => ({ kind: 'list', name: service.value, label: service.label, item: 'text', help: tr('Email addresses. Leave empty to use the inbox above.') })),
  ),
  text('careersInbox', tr('Inbox for job applications'), { required: true }),
  number('retentionMonths', tr('Keep job applications for (months)'), { required: true, min: 1 }),
]

export const spamFields: FieldDef[] = [
  toggle('turnstileEnabled', tr('Cloudflare Turnstile check on forms'), false, tr('Needs the site key below and TURNSTILE_SECRET on the API server. Until both are set, forms are not checked.')),
  text('turnstileSiteKey', tr('Turnstile site key'), { optional: true }),
  number('minFillSeconds', tr('Shortest time to fill a form (seconds)'), { required: true, min: 0, max: 60, help: tr('Faster submissions are treated as automated and ignored.') }),
]
