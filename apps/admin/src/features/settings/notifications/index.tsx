import { tr } from '@/i18n/tr'
import { NotificationSettingsSchema } from '@repo/shared'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { SectionEditor } from '@/components/cms/form'
import { Skeleton } from '@/components/ui/skeleton'
import { notificationFields } from '@/features/content/fields'
import { useServiceChoices } from '@/features/content/use-options'
import { ContentSection } from '../components/content-section'
import { FollowUpTemplatesForm } from './follow-up-templates'
import { NOTIFICATION_DEFAULTS, recipientsByServiceId } from './recipients'

export function NotificationSettingsFeature() {
  const { data, isError } = useServiceChoices()
  // Without the services (a role that may not view them, or a failed request) the inboxes can still be changed.
  const services = data ?? (isError ? [] : undefined)
  const fields = notificationFields(services ?? []).filter((field) => field.name !== 'serviceRecipients' || Boolean(services?.length))

  return (
    <ContentSection title={tr('Notifications & retention')} desc={tr('Where inquiries and job applications are emailed, and how long applications are kept.')}>
      <div data-testid='notification-settings-feature'>
        {isError && (
          <Alert className='mb-4'>
            <AlertDescription>{tr('The services could not be loaded, so recipients per service cannot be edited here. Saved recipients stay as they are.')}</AlertDescription>
          </Alert>
        )}
        {/* The form is built from the list of services, so it waits for them. */}
        {services ? (
          <SectionEditor
            type='notification-settings'
            fields={fields}
            schema={NotificationSettingsSchema}
            initial={NOTIFICATION_DEFAULTS}
            prepare={(stored) => recipientsByServiceId(stored, services)}
          />
        ) : (
          <Skeleton className='h-64 w-full' />
        )}
        <FollowUpTemplatesForm />
      </div>
    </ContentSection>
  )
}
