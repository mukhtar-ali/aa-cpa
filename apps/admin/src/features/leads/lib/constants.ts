import { tr } from '@/i18n/tr'
import type { LeadStatus } from '@repo/shared'

export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'closed', 'spam']

/** What each way of sending an inquiry from the website is called here. */
export const SOURCE_LABELS: Record<string, string> = {
  quote: tr('Quote request'),
  contact: tr('Contact form'),
  estimator: tr('Fee estimator'),
  service_page: tr('Service page'),
}
