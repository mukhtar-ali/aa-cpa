import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { LoadError } from '@/components/load-error'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { formResolver } from '@/lib/form-resolver'
import { Loader2 } from 'lucide-react'
import {
  getDefaultSeoContent,
  SeoContentSchema,
  SeoPage,
  type SeoContentModel,
} from '@repo/shared'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { LANGUAGES, LanguageTabs, type LanguageCode } from '@/components/language-tabs'
import { SearchSnippetPreview } from '@/components/cms/search-snippet-preview'
import { useSeo, useUpdateSeo } from '@/features/settings/hooks/use-seo'

export const PAGE_KEYS = [
  { key: SeoPage.Home, label: tr('الرئيسية (Home)'), slug: '' },
  { key: SeoPage.About, label: tr('من نحن (About us)'), slug: 'about' },
  { key: SeoPage.Services, label: tr('الخدمات (Services)'), slug: 'services' },
  { key: SeoPage.Sectors, label: tr('القطاعات (Sectors)'), slug: 'sectors' },
  { key: SeoPage.Articles, label: tr('المقالات والبحوث (Articles)'), slug: 'articles' },
  { key: SeoPage.Careers, label: tr('الوظائف (Careers)'), slug: 'careers' },
  { key: SeoPage.Contact, label: tr('تواصل معنا (Contact)'), slug: 'contact' },
  { key: SeoPage.Privacy, label: tr('سياسة الخصوصية (Privacy policy)'), slug: 'privacy' },
  { key: SeoPage.Terms, label: tr('الشروط والأحكام (Terms & conditions)'), slug: 'terms' },
  { key: SeoPage.Accessibility, label: tr('إمكانية الوصول (Accessibility)'), slug: 'accessibility' },
] as const

/** Per-page SEO form. Omit `pageKey` to show the page selector (Settings → SEO settings). */
export function PageSeoForm({ pageKey }: { pageKey?: SeoPage } = {}) {
  const canSave = useAreaAccess('page_seo').update
  const [selectedPage, setSelectedPage] = useState<SeoPage>(SeoPage.Home)
  const [lang, setLang] = useState<LanguageCode>('ar')
  const activePageKey = pageKey ?? selectedPage

  const { data, isLoading, isError, error, refetch } = useSeo(activePageKey)
  const updateSeoMutation = useUpdateSeo(activePageKey)

  const form = useForm<SeoContentModel>({
    resolver: formResolver(SeoContentSchema),
    defaultValues: getDefaultSeoContent(),
  })

  // ADM-14: leaving the page or reloading with unsaved changes asks first.
  useUnsavedChanges(form.formState.isDirty)

  useEffect(() => {
    if (data) {
      form.reset(data)
    }
  }, [data, form, activePageKey])

  const onSubmit = async (values: SeoContentModel) => {
    await updateSeoMutation.mutateAsync(values)
  }

  const currentTitle = useWatch({ control: form.control, name: `title.${lang}` }) || ''
  const currentDesc = useWatch({ control: form.control, name: `description.${lang}` }) || ''
  const currentNoindex = useWatch({ control: form.control, name: 'noindex' }) || false
  const currentPageObj = PAGE_KEYS.find((p) => p.key === activePageKey)

  return (
    <div className='flex flex-col gap-6'>
      {pageKey ? (
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <p className='text-sm text-muted-foreground'>
            {tr('Leave a field empty to use the site-wide default from Settings → SEO settings.')}
          </p>
          <LanguageTabs value={lang} onValueChange={setLang} />
        </div>
      ) : (
        <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
          <div className='w-full sm:w-72'>
            <label className='text-xs font-medium text-muted-foreground mb-1 block'>
              {tr('Select page to configure SEO')}
            </label>
            <Select value={selectedPage} onValueChange={(value) => setSelectedPage(value as SeoPage)}>
              <SelectTrigger>
                <SelectValue placeholder={tr('Select page')} />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {PAGE_KEYS.map((page) => (
                    <SelectItem key={page.key} value={page.key}>
                      {page.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          <div className='pt-4 sm:pt-0'>
            <LanguageTabs value={lang} onValueChange={setLang} />
          </div>
        </div>
      )}

      {isError ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className='flex flex-col gap-4'>
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className='h-10 w-full' />
          ))}
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='flex flex-col gap-6'>
            {/* Live Search Snippet Preview */}
            <SearchSnippetPreview
              title={currentTitle}
              description={currentDesc}
              slug={currentPageObj?.slug || ''}
              lang={lang}
              noindex={currentNoindex}
            />

            {/* Language-specific Fields */}
            {LANGUAGES.map((l) => (
              <div key={l.code} className={l.code === lang ? 'flex flex-col gap-4' : 'hidden'}>
                <FormField
                  control={form.control}
                  name={`title.${l.code}`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr('Meta title ({label})', { label: l.label })}</FormLabel>
                      <FormControl>
                        <Input
                          dir={l.code === 'ar' ? 'rtl' : 'ltr'}
                          placeholder={l.code === 'ar' ? 'عنوان الصفحة لمحركات البحث' : tr('Page meta title')}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        {tr('Ideal length is ≤ 60 characters to avoid truncation in Google results.')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={`description.${l.code}`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr('Meta description ({label})', { label: l.label })}</FormLabel>
                      <FormControl>
                        <Textarea
                          dir={l.code === 'ar' ? 'rtl' : 'ltr'}
                          rows={3}
                          placeholder={l.code === 'ar' ? 'وصف الصفحة لمحركات البحث...' : tr('Page meta description...')}
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
                      <FormDescription>
                        {tr('Recommended 120–160 characters for complete snippets without ellipsis.')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name={`keywords.${l.code}`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{tr('Keywords ({label})', { label: l.label })}</FormLabel>
                      <FormControl>
                        <Input
                          dir={l.code === 'ar' ? 'rtl' : 'ltr'}
                          placeholder={tr('comma, separated, keywords')}
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            ))}

            {/* Shared SEO / Indexing options */}
            <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-md border p-4 bg-muted/20'>
              <FormField
                control={form.control}
                name='ogImage'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr('Open Graph image (social sharing)')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={tr('https://...')}
                        {...field}
                        value={typeof field.value === 'string' ? field.value : (field.value?.url ?? '')}
                      />
                    </FormControl>
                    <FormDescription>
                      {tr('Custom 1200×630 image. If empty, the automated brand OG generator is used.')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='canonicalUrl'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr('Canonical URL')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={tr('https://aacpa.sa/...')}
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormDescription>
                      {tr('Leave blank to default to standard canonical URL.')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='noindex'
                render={({ field }) => (
                  <FormItem className='flex flex-row items-center justify-between rounded-lg border p-3 sm:col-span-2 bg-card'>
                    <div className='flex flex-col gap-0.5'>
                      <FormLabel>{tr('Exclude from search (noindex)')}</FormLabel>
                      <FormDescription>
                        {tr('Instructs search engine crawlers not to index or display this page in results.')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value ?? false}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            {canSave && (
              <Button className='self-start' type='submit' disabled={updateSeoMutation.isPending}>
                {updateSeoMutation.isPending && <Loader2 className='size-4 animate-spin' />}
                {updateSeoMutation.isPending ? tr('Saving...') : tr('Save SEO for {value}', { value: currentPageObj?.label ?? '' })}
              </Button>
            )}
          </form>
        </Form>
      )}
    </div>
  )
}
