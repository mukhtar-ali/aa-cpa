import { tr } from '@/i18n/tr'
import { SpamSettingsSchema } from '@repo/shared'
import { SectionEditor } from '@/components/cms/form'
import { spamFields } from '@/features/content/fields'
import { ContentSection } from '../components/content-section'

export function SpamSettingsFeature() {
  return (
    <ContentSection title={tr('Spam & bot protection')} desc={tr('Protects the public forms: contact, quote requests and job applications.')}>
      <div data-testid='spam-settings-feature'>
        <SectionEditor type='spam-settings' fields={spamFields} schema={SpamSettingsSchema} initial={{ turnstileEnabled: false, turnstileSiteKey: '', minFillSeconds: 3 }} />
      </div>
    </ContentSection>
  )
}
