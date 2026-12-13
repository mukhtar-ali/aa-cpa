import { tr } from '@/i18n/tr'
import { ContentSection } from '../components/content-section'
import { AppearanceForm } from './appearance-form'

export function SettingsAppearance() {
  return (
    <ContentSection
      title={tr('Appearance')}
      desc={tr('Customize the appearance of the app. Automatically switch between day and night themes.')}
    >
      <AppearanceForm />
    </ContentSection>
  )
}
