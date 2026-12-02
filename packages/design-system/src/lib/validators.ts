/** Field length limits matching `@repo/shared` schemas so client-side validation catches oversized input before sending. */
export const FORM_LIMITS = {
  nameMax: 100,
  companyMax: 150,
  messageMin: 10,
  messageMax: 3000,
  coverLetterMax: 2000,
} as const;

/** Saudi mobile: 05xxxxxxxx, 5xxxxxxxx, +9665xxxxxxxx or 009665xxxxxxxx (spaces and dashes allowed; Arabic-Indic digits are converted). */
export function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function isSaudiMobile(value: string): boolean {
  const cleaned = normalizeDigits(value).replace(/[\s\-.()[\]]/g, '');
  return /^(?:(?:\+966|00966|0)?5\d{8})$/.test(cleaned);
}

/** Matches Zod 4's `emailValidation` (`z.regexes.email`). */
export function isEmail(value: string): boolean {
  return /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.test(value.trim());
}
