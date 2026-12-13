import z from 'zod'

// The router parses search values as JSON, so `otp=123456` arrives as the number 123456 (only codes starting with 0
// stay strings). ADM-12: z.string() then failed and .catch('') emptied the code, breaking most emailed links.
const asText = z.preprocess((value) => (typeof value === 'number' ? String(value) : value), z.string().optional().catch(''))

export const resetPasswordSearchSchema = z.object({
  email: asText,
  otp: asText,
})
