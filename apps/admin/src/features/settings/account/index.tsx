import { tr } from '@/i18n/tr'
import { ContentSection } from '../components/content-section'
import { AccountForm } from './account-form'

export function SettingsAccount() {
  return (
    <ContentSection
      title={tr('Account')}
      desc={tr('Update your account settings. Set your preferred language and timezone.')}
    >
      <AccountForm />
    </ContentSection>
  )
}
