import type { FormValue } from '@/components/cms/form'

/** What the API uses while nothing has been saved. */
export const NOTIFICATION_DEFAULTS: FormValue = {
  defaultInbox: 'info@aacpa.sa',
  careersInbox: 'careers@aacpa.sa',
  retentionMonths: 12,
  serviceRecipients: {},
}

/** Recipients saved under a service's slug (the first content was written that way) are shown, and saved, under its id. */
export function recipientsByServiceId(data: FormValue, services: { value: string; slug: string }[]): FormValue {
  const recipients = { ...(data.serviceRecipients as Record<string, unknown> | undefined) }
  for (const { value: id, slug } of services) {
    if (!(slug in recipients)) continue
    if (!(id in recipients)) recipients[id] = recipients[slug]
    delete recipients[slug]
  }
  return { ...data, serviceRecipients: recipients }
}
