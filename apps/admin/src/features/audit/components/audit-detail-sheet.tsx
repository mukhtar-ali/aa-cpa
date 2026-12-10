import type { AuditEvent } from '@repo/shared'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime } from '@/i18n/format'
import { useLanguage } from '@/i18n/language-context'
import { useT } from '@/i18n/use-t'
import { actorLabel, displayValue } from '../labels'

export function AuditDetailSheet({ event, onOpenChange }: { event: AuditEvent | null; onOpenChange: (open: boolean) => void }) {
  const t = useT()
  const language = useLanguage()
  const none = t('common.none')
  const changes = Object.entries(event?.changes ?? {})
  const meta = Object.entries(event?.meta ?? {})

  return (
    <Sheet open={event !== null} onOpenChange={onOpenChange}>
      <SheetContent className='w-full overflow-y-auto sm:max-w-xl'>
        {event && (
          <>
            <SheetHeader>
              <SheetTitle>{t('audit.detail.title')}</SheetTitle>
              <SheetDescription>
                {t(`audit.actions.${event.action}` as never)}
                {' · '}
                {formatDateTime(event.at, language)}
              </SheetDescription>
            </SheetHeader>
            <dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 text-sm'>
              <dt className='text-muted-foreground'>{t('audit.columns.actor')}</dt>
              <dd>{actorLabel(event, t)}</dd>
              <dt className='text-muted-foreground'>{t('audit.columns.target')}</dt>
              <dd>
                {t(`audit.targetTypes.${event.targetType}` as never)}
                {event.targetLabel ? ` · ${event.targetLabel}` : ''}
              </dd>
              <dt className='text-muted-foreground'>{t('audit.detail.ipAddress')}</dt>
              <dd className='font-mono text-xs' dir='ltr'>{event.ipAddress ?? none}</dd>
            </dl>
            <section className='px-4' aria-labelledby='audit-changes'>
              <h3 id='audit-changes' className='mb-2 text-sm font-semibold'>{t('audit.detail.changes')}</h3>
              {changes.length === 0 ? (
                <p className='text-sm text-muted-foreground'>{t('audit.detail.noChanges')}</p>
              ) : (
                <div className='rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('audit.detail.field')}</TableHead>
                        <TableHead>{t('common.from')}</TableHead>
                        <TableHead>{t('common.to')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {changes.map(([field, change]) => (
                        <TableRow key={field}>
                          <TableCell className='font-mono text-xs' dir='ltr'>{field}</TableCell>
                          <TableCell className='max-w-48 text-xs break-words whitespace-normal'>{displayValue(change.from, none)}</TableCell>
                          <TableCell className='max-w-48 text-xs break-words whitespace-normal'>{displayValue(change.to, none)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </section>
            {meta.length > 0 && (
              <section className='px-4 pb-6' aria-labelledby='audit-meta'>
                <h3 id='audit-meta' className='mb-2 text-sm font-semibold'>{t('audit.detail.meta')}</h3>
                <dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs'>
                  {meta.map(([key, value]) => (
                    <div key={key} className='contents'>
                      <dt className='font-mono text-muted-foreground' dir='ltr'>{key}</dt>
                      <dd className='break-words'>{displayValue(value, none)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
