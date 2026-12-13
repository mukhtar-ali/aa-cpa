import { NotificationSettingsSchema } from '@repo/shared'
import { describe, expect, it } from 'vitest'
import { toFormValue, validateForm } from '@/components/cms/form/model'
import { notificationFields, spamFields } from '@/features/content/fields'
import { NOTIFICATION_DEFAULTS, recipientsByServiceId } from './recipients'

const services = [
  { value: 'id-audit', slug: 'external-audit', label: 'External audit' },
  { value: 'id-zakat', slug: 'zakat', label: 'Zakat' },
]

describe('notification settings', () => {
  it('moves recipients saved under a slug to the service id, keeping what is already under the id', () => {
    const data = { serviceRecipients: { 'external-audit': ['a@x.sa'], zakat: ['old@x.sa'], 'id-zakat': ['new@x.sa'] } }
    expect(recipientsByServiceId(data, services).serviceRecipients).toEqual({ 'id-audit': ['a@x.sa'], 'id-zakat': ['new@x.sa'] })
  })

  it('saves the inboxes and the recipients of each service', () => {
    const fields = notificationFields(services)
    const value = toFormValue(fields, { ...NOTIFICATION_DEFAULTS, serviceRecipients: { 'id-audit': ['a@x.sa', ''] } })
    const { errors, payload } = validateForm(fields, value, NotificationSettingsSchema)
    expect(errors).toEqual({})
    expect(payload).toMatchObject({ defaultInbox: 'info@aacpa.sa', retentionMonths: 12, serviceRecipients: { 'id-audit': ['a@x.sa'], 'id-zakat': [] } })
  })

  it('rejects an address that is not an email', () => {
    const fields = notificationFields(services)
    const value = toFormValue(fields, { ...NOTIFICATION_DEFAULTS, serviceRecipients: { 'id-audit': ['nobody'] } })
    expect(Object.keys(validateForm(fields, value, NotificationSettingsSchema).errors)).toEqual(['serviceRecipients.id-audit.0'])
  })

  it('offers the three spam settings the API reads', () => {
    expect(spamFields.map((field) => field.name)).toEqual(['turnstileEnabled', 'turnstileSiteKey', 'minFillSeconds'])
  })
})
