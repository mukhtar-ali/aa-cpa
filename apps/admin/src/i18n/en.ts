/**
 * English admin dictionary (feature 005, constitution III). Arabic lives in `ar.ts` with exactly the same keys; a key
 * missing there fails type-check. `{name}` placeholders are filled by `t()`; plural entries hold one form per
 * `Intl.PluralRules` category the language uses.
 */
export const en = {
  nav: {
    auditLog: 'Audit log',
  },
  common: {
    all: 'All',
    loadMore: 'Load more',
    loading: 'Loading…',
    close: 'Close',
    clearFilters: 'Clear filters',
    from: 'From',
    to: 'To',
    none: '—',
    cancel: 'Cancel',
  },
  reorder: {
    button: 'Reorder',
    description:
      'Drag a row by its handle (or focus the handle and use Space and the arrow keys), or use the arrows. The website lists the items in this order.',
    scope: 'Page',
    draft: 'Draft',
    save: 'Save order',
    saving: 'Saving…',
    saved: 'Order saved',
    saveFailed: 'Could not save the order',
    loadFailed: 'Could not load the items.',
    empty: 'There is nothing to put in order yet.',
    conflict: 'The order changed while you were editing. This is the current order: make your change again.',
    titles: {
      services: 'Reorder services',
      sectors: 'Reorder sectors',
      offices: 'Reorder offices',
      faqs: 'Reorder questions',
      testimonials: 'Reorder testimonials',
      clientLogos: 'Reorder client logos',
      credentials: 'Reorder credentials',
      jobs: 'Reorder job postings',
    },
    dragItem: 'Drag item {n} to reorder',
    moveUp: 'Move item {n} up',
    moveDown: 'Move item {n} down',
    logoRow: 'Row {row}',
    faqScopes: {
      global: 'General questions',
      contact: 'Contact page',
      service: 'Service: {name}',
    },
  },
  audit: {
    title: 'Audit log',
    description: 'Who did what and when. Events cannot be edited or deleted; they are kept for five years.',
    exportCsv: 'Export CSV',
    exportFailed: 'The export failed. Try again.',
    filters: {
      actor: 'Person',
      anyActor: 'Anyone',
      action: 'Action',
      anyAction: 'Any action',
      targetType: 'Item type',
      anyTargetType: 'Any item type',
      search: 'Search by item name or email',
      fromDate: 'From date',
      toDate: 'To date',
    },
    columns: {
      at: 'Time',
      actor: 'Person',
      action: 'Action',
      target: 'Item',
      summary: 'Summary',
    },
    empty: {
      title: 'No events found',
      filtered: 'Try changing or clearing the filters.',
      none: 'Events appear here as soon as anyone changes something in the admin.',
    },
    detail: {
      title: 'Event details',
      ipAddress: 'IP address',
      changes: 'Changes',
      field: 'Field',
      noChanges: 'This event records no field changes.',
      meta: 'Details',
      system: 'System',
      anonymous: 'Not signed in',
    },
    summary: {
      fields: { one: '{count} field changed', other: '{count} fields changed' },
    },
    groups: {
      content: 'Content',
      settings: 'Settings and system',
      people: 'People and access',
      privacy: 'Privacy and documents',
      misc: 'Other',
    },
    actions: {
      'auth.sign_in.success': 'Signed in',
      'auth.sign_in.failure': 'Failed sign-in',
      'content.create': 'Created',
      'content.update': 'Edited',
      'content.publish': 'Published',
      'content.unpublish': 'Unpublished',
      'content.delete': 'Deleted',
      'content.reorder': 'Reordered',
      'section.update': 'Page section edited',
      'settings.update': 'Settings changed',
      'estimator.update': 'Estimator pricing changed',
      'redirect.create': 'Redirect added',
      'redirect.update': 'Redirect edited',
      'redirect.delete': 'Redirect deleted',
      'redirect.import': 'Redirects imported',
      'user.create': 'User added',
      'user.update': 'User edited',
      'user.deactivate': 'User deactivated',
      'user.delete': 'User deleted',
      'user.permissions': 'Permissions changed',
      'cv.view': 'CV viewed',
      'cv.download': 'CV downloaded',
      'privacy.export': 'Personal data exported',
      'privacy.erase': 'Personal data erased',
      'lead.update': 'Enquiry updated',
      'lead.bulk_update': 'Enquiries updated in bulk',
      'application.update': 'Application updated',
      'application.bulk_update': 'Applications updated in bulk',
      'media.alt_update': 'Image details edited',
      'media.delete': 'Image deleted',
      'revision.restore': 'Earlier version restored',
      'system.maintenance_on': 'Maintenance mode on',
      'system.maintenance_off': 'Maintenance mode off',
      'system.refresh': 'Public site refreshed',
      'audit.export': 'Audit log exported',
      'audit.prune': 'Old events removed',
      'admin.write': 'Other change',
    },
    targetTypes: {
      service: 'Service',
      sector: 'Sector',
      article: 'Article',
      author: 'Author',
      article_category: 'Article category',
      job: 'Job posting',
      job_department: 'Job department',
      office: 'Office',
      testimonial: 'Testimonial',
      client_logo: 'Client logo',
      credential: 'Credential',
      faq: 'FAQ',
      section: 'Page section',
      settings: 'Settings',
      estimator: 'Fee estimator',
      redirect: 'Redirect',
      user: 'User',
      lead: 'Enquiry',
      application: 'Job application',
      media: 'Image',
      privacy: 'Personal data',
      revision: 'Version',
      system: 'System',
      audit: 'Audit log',
    },
  },
} as const

/** A plural entry: one string per `Intl.PluralRules` category; `other` is required. */
export type PluralForms = Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many', string>> & { other: string }

/** The same shape as `T` with every leaf a string (what `ar.ts` must satisfy); plural entries may differ in forms. */
export type DeepStringRecord<T> = {
  -readonly [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends { other: string }
      ? PluralForms
      : DeepStringRecord<T[K]>
}

export type Dictionary = DeepStringRecord<typeof en>
