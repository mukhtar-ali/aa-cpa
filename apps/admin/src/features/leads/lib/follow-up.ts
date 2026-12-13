import type { FollowUpTemplatesModel, LeadAdmin } from '@repo/shared'

/**
 * The number as WhatsApp wants it (country code, digits only), or null when it cannot be told. Saudi mobiles may be
 * written `05…`, `5…`, `9665…`, `+966…` or `00966…`; other countries only when already written internationally.
 */
export function toE164Saudi(mobile: string | null | undefined): string | null {
  const cleaned = (mobile ?? '').replace(/[\s\-().]/g, '')
  const saudi = /^(?:(?:\+|00)?966)?0?(5\d{8})$/.exec(cleaned)
  if (saudi) return `966${saudi[1]}`
  const international = /^(?:\+|00)([1-9]\d{7,14})$/.exec(cleaned)
  return international ? international[1] : null
}

type FollowUpLead = Pick<LeadAdmin, 'fullName' | 'mobile' | 'email' | 'language' | 'service'>

/** The greeting in the lead's language with `{name}` and `{service}` filled in. */
function fill(template: string, lead: FollowUpLead) {
  const en = lead.language === 'en'
  const titles = en ? [lead.service?.title.en, lead.service?.title.ar] : [lead.service?.title.ar, lead.service?.title.en]
  const service = titles.find(Boolean) ?? (en ? 'our services' : 'خدماتنا')
  // One pass, so a name that happens to contain "{service}" stays as written.
  return template.replace(/\{(name|service)\}/g, (_, key: string) => (key === 'name' ? lead.fullName : service))
}

export function whatsappUrl(lead: FollowUpLead, templates: FollowUpTemplatesModel): string | null {
  const number = toE164Saudi(lead.mobile)
  if (!number) return null
  const text = fill(lead.language === 'en' ? templates.whatsappEn : templates.whatsappAr, lead)
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}

export function mailtoUrl(lead: FollowUpLead, templates: FollowUpTemplatesModel): string | null {
  if (!lead.email) return null
  const en = lead.language === 'en'
  const subject = fill(en ? templates.emailSubjectEn : templates.emailSubjectAr, lead)
  const body = fill(en ? templates.emailBodyEn : templates.emailBodyAr, lead).replace(/\r?\n/g, '\r\n')
  // Encoded so an address cannot add its own headers to the message.
  const to = encodeURIComponent(lead.email).replace(/%40/g, '@')
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
