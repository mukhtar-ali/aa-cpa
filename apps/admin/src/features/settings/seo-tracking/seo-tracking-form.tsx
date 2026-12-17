import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useEffect, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { formResolver } from '@/lib/form-resolver'
import { Loader2 } from 'lucide-react'
import { getDefaultGlobalSeoSettings, GlobalSeoSettingsSchema, type GlobalSeoSettingsModel } from '@repo/shared'
import { Button } from '@/components/ui/button'
import { LoadError } from '@/components/load-error'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { LANGUAGES, LanguageTabs, type LanguageCode } from '@/components/language-tabs'
import { SearchSnippetPreview } from '@/components/cms/search-snippet-preview'
import { BilingualField } from '@/components/cms/BilingualField'
import { useGlobalSeo, useUpdateGlobalSeo } from '../hooks/use-global-seo'

const CONSENT_TEXT_FIELDS = [
  { key: 'bannerTitle', label: tr('Banner title'), multiline: false },
  { key: 'bannerDescription', label: tr('Banner description'), multiline: true },
  { key: 'acceptAllLabel', label: tr('Accept all button'), multiline: false },
  { key: 'rejectAllLabel', label: tr('Reject non-essential button'), multiline: false },
  { key: 'customizeLabel', label: tr('Preferences button'), multiline: false },
  { key: 'analyticsDescription', label: tr('Analytics category description'), multiline: true },
  { key: 'marketingDescription', label: tr('Marketing category description'), multiline: true },
] as const

export function SeoTrackingForm({ section = 'all' }: { section?: 'defaults' | 'tracking' | 'all' }) {
  const canSave = useAreaAccess('page_seo').update
  const showDefaults = section !== 'tracking'
  const showTracking = section !== 'defaults'
  const { data, isLoading, isError, error, refetch } = useGlobalSeo()
  const updateGlobalSeo = useUpdateGlobalSeo()
  const [lang, setLang] = useState<LanguageCode>('en')

  const form = useForm<GlobalSeoSettingsModel>({
    resolver: formResolver(GlobalSeoSettingsSchema),
    defaultValues: getDefaultGlobalSeoSettings(),
  })
  const currentTitle = useWatch({ control: form.control, name: `metaTitleTemplate.${lang}` }) || ''
  const currentDesc = useWatch({ control: form.control, name: `metaDescription.${lang}` }) || ''

  // ADM-14: leaving the page or reloading with unsaved changes asks first.
  useUnsavedChanges(form.formState.isDirty)

  useEffect(() => {
    if (data) form.reset(data)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const onSubmit = async (values: GlobalSeoSettingsModel) => {
    await updateGlobalSeo.mutateAsync(values)
  }

  if (isError) {
    return <LoadError error={error} onRetry={() => void refetch()} />
  }

  if (isLoading) {
    return (
      <div className='flex flex-col gap-4'>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className='h-10 w-full' />
        ))}
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='flex flex-col gap-6'>
        {showDefaults && (
          <SearchSnippetPreview
            title={currentTitle}
            description={currentDesc}
            slug=''
            lang={lang}
          />
        )}
        {showDefaults && <LanguageTabs value={lang} onValueChange={setLang} />}
        {showDefaults && (
          <>
        {LANGUAGES.map((l) => (
          <div key={l.code} className={l.code === lang ? 'flex flex-col gap-4' : 'hidden'}>
            <FormField
              control={form.control}
              name={`metaTitleTemplate.${l.code}`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Default meta title ({label})', { label: l.label })}</FormLabel>
                  <FormControl>
                    <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} {...field} />
                  </FormControl>
                  <FormDescription>
                    {tr('Used when a page doesn\'t set its own title.')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`metaDescription.${l.code}`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Default meta description ({label})', { label: l.label })}</FormLabel>
                  <FormControl>
                    <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`keywords.${l.code}`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Default keywords ({label})', { label: l.label })}</FormLabel>
                  <FormControl>
                    <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder={tr('comma, separated, keywords')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        ))}

        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <FormField
            control={form.control}
            name='ogImage'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tr('Default Open Graph image')}</FormLabel>
                <FormControl>
                  <Input placeholder={tr('https://...')} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='canonicalBase'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tr('Canonical base URL')}</FormLabel>
                <FormControl>
                  <Input placeholder={tr('https://example.com')} {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='robotsDirective'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tr('Robots directive')}</FormLabel>
                <FormControl>
                  <Input placeholder={tr('index, follow')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

          </>
        )}

        {showTracking && (
        <div className='flex flex-col gap-4 rounded-md border p-4'>
          <p className='text-sm font-medium text-muted-foreground'>{tr('Tracking & analytics')}</p>
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <FormField
              control={form.control}
              name='googleAnalyticsId'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Google Analytics 4 ID (GA4)')}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={tr('G-XXXXXXXXXX')}
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) => {
                        field.onChange(e)
                        form.setValue('gaMeasurementId', e.target.value)
                      }}
                    />
                  </FormControl>
                  <FormDescription>{tr('Format: G-XXXXXXXXXX')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='googleTagManagerId'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Google Tag Manager ID (GTM)')}</FormLabel>
                  <FormControl>
                    <Input
                      placeholder={tr('GTM-XXXXXXX')}
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) => {
                        field.onChange(e)
                        form.setValue('gtmId', e.target.value)
                      }}
                    />
                  </FormControl>
                  <FormDescription>
                    {tr('Format: GTM-XXXXXXX')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='metaPixelId'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Meta (Facebook) pixel ID')}</FormLabel>
                  <FormControl>
                    <Input placeholder={tr('Numeric ID e.g. 123456789012345')} {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormDescription>{tr('Loads only after user grants marketing consent.')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='consentVersion'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tr('Consent policy version')}</FormLabel>
                  <FormControl>
                    <Input placeholder='1.0' {...field} value={field.value ?? '1.0'} />
                  </FormControl>
                  <FormDescription>
                    {tr('Bumping this version (e.g. 1.0 → 1.1) prompts all visitors for consent again.')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>
        )}

        {showTracking && (
          <div className='flex flex-col gap-4 rounded-lg border p-4'>
            <div>
              <h3 className='text-lg font-semibold'>{tr('Cookie banner texts (optional)')}</h3>
              <p className='text-muted-foreground text-sm'>
                {tr('Leave a field empty to use the built-in Arabic/English wording. Have the legal advisor approve any change, then bump the consent version above.')}
              </p>
            </div>
            {CONSENT_TEXT_FIELDS.map(({ key, label, multiline }) => (
              <Controller
                key={key}
                control={form.control}
                name={`consentTexts.${key}`}
                render={({ field }) => (
                  <BilingualField
                    label={label}
                    namePrefix={`consent-${key}`}
                    multiline={multiline}
                    value={(field.value as { ar: string; en: string } | undefined) ?? { ar: '', en: '' }}
                    onChange={field.onChange}
                    placeholderAr='اتركه فارغاً لاستخدام النص الافتراضي'
                    placeholderEn='Leave empty to use the default text'
                  />
                )}
              />
            ))}
          </div>
        )}

        {canSave && (
          <Button className='self-start' type='submit' disabled={updateGlobalSeo.isPending}>
            {updateGlobalSeo.isPending && <Loader2 className='size-4 animate-spin' />}
            {updateGlobalSeo.isPending ? tr('Saving...') : tr('Save changes')}
          </Button>
        )}
      </form>
    </Form>
  )
}
