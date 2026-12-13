import { tr } from '@/i18n/tr'
import { ContentSection } from '../components/content-section'
import { EmailSettingsForm } from './email-settings-form'

export function SettingsEmail() {
  return (
    <ContentSection title={tr('Email settings')} desc={tr('SMTP configuration used to send system emails.')}>
      <EmailSettingsForm />
    </ContentSection>
  )
}
