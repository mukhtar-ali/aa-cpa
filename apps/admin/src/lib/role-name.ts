import { useLanguage } from '@/i18n/language-context'

/** A role's name in the admin's language. */
export function useRoleName() {
  const language = useLanguage()
  return (role: { nameAr: string; nameEn: string }) => (language === 'ar' ? role.nameAr : role.nameEn)
}
