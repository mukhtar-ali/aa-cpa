import { tr } from '@/i18n/tr'
import { ContentSection } from '../components/content-section'
import { ProfileForm } from './profile-form'

export function SettingsProfile() {
  return (
    <ContentSection
      title={tr('Profile')}
      desc={tr('This is how others will see you on the site.')}
    >
      <ProfileForm />
    </ContentSection>
  )
}
