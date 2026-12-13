import { tr } from '@/i18n/tr'
export const APPLICATION_STATUS_OPTIONS = [
  { value: 'pending', label: tr('Pending') },
  { value: 'reviewed', label: tr('Reviewed') },
  { value: 'shortlisted', label: tr('Shortlisted') },
  { value: 'interview', label: tr('Interview') },
  { value: 'offer', label: tr('Offer') },
  { value: 'hired', label: tr('Hired') },
  { value: 'rejected', label: tr('Rejected') },
] as const

export const applicationStatusLabel = (value: string) => APPLICATION_STATUS_OPTIONS.find((s) => s.value === value)?.label ?? value
