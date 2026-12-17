import { pickText, tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { PublishNote } from '@/components/publish-note'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { RelatedChecklist, TagRows } from '@/components/cms/RowEditors'
import { getAdminSectors } from '@/lib/sectors-api'
import { getAdminServices } from '@/lib/services-api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { applyServerFieldErrors } from '@/lib/server-field-errors'
import { useQuery } from '@tanstack/react-query'
import { formResolver } from '@/lib/form-resolver'
import { Loader2 } from 'lucide-react'
import { getDefaultNewsForm, NewsFormSchema, type NewsFormModel, type NewsModel } from '@repo/shared'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SelectGroup } from '@/components/ui/select'
import { ImageInput } from '@/components/cms/form/ImageInput'
import { useUploading } from '@/components/upload/upload-tracker'
import { RichTextEditor } from '@/components/rich-text/rich-text-editor'
import { PublishDateInput } from '@/components/publish-date-input'
import { LANGUAGES, LanguageTabs } from '@/components/language-tabs'
import { SearchSnippetPreview } from '@/components/cms/search-snippet-preview'
import { ogImageUrl } from '@/lib/og-image'
import { getAdminArticleCategories, getAdminAuthors } from '@/lib/reference-api'
import { coverImageForForm, coverImageForInput } from '../cover-image'
import { useCreateNews, useUpdateNews } from '../hooks/use-news'

type NewsActionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: NewsModel | null
}

function toFormValues(news?: NewsModel | null): NewsFormModel {
  if (!news) return getDefaultNewsForm()
  // The admin list model does not declare every field the form edits (the API returns them); read them loosely.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyNews = news as any
  return {
    title: news.title,
    excerpt: news.excerpt,
    body: news.body,
    metaTitle: news.metaTitle,
    metaDescription: news.metaDescription,
    keywords: news.keywords,
    thumbnail: coverImageForForm(anyNews.thumbnail),
    pageImage: coverImageForForm(anyNews.pageImage),
    categoryId: anyNews.categoryId ?? undefined,
    authorId: anyNews.authorId ?? undefined,
    readingMinutes: anyNews.readingMinutes ?? undefined,
    tocEnabled: anyNews.tocEnabled ?? true,
    publishedAt: anyNews.publishedAt ?? undefined,
    tags: anyNews.tags ?? [],
    sectorIds: anyNews.sectorIds ?? [],
    serviceIds: anyNews.serviceIds ?? [],
    isPublished: news.isPublished,
    isFeatured: news.isFeatured,
    ogImage: ogImageUrl(anyNews.ogImage),
    noindex: anyNews.noindex ?? false,
    slug: news.slug,
  }
}

export function NewsActionDialog({ open, onOpenChange, currentRow }: NewsActionDialogProps) {
  const isEdit = !!currentRow
  const access = useAreaAccess('news')
  // Something already on the website can only be saved with Publish; without it new work stays a draft.
  const maySave = access.canChange(currentRow?.isPublished)
  const createNews = useCreateNews()
  const updateNews = useUpdateNews()
  const [lang, setLang] = useState<'en' | 'ar'>('ar')

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-article-categories'],
    queryFn: getAdminArticleCategories,
    enabled: open,
  })

  const { data: authors = [] } = useQuery({
    queryKey: ['admin-authors'],
    queryFn: getAdminAuthors,
    enabled: open,
  })

  // Related sectors and services (FR-011). The sector links on the website and the case-story cards use them.
  const sectors = useQuery({ queryKey: ['admin-sectors', 'article-links'], queryFn: () => getAdminSectors({ page: 1, limit: 100 }), enabled: open })
  const services = useQuery({ queryKey: ['admin-services', 'article-links'], queryFn: () => getAdminServices({ page: 1, limit: 100 }), enabled: open })
  const linkOptions = (items: { id: string; title?: { ar?: string; en?: string }; slug?: string }[] | undefined) =>
    (items ?? []).map((item) => ({ id: item.id, label: pickText(item.title) || item.slug || item.id }))

  const form = useForm<NewsFormModel>({
    resolver: formResolver(NewsFormSchema),
    defaultValues: toFormValues(currentRow),
  })
  // What the search preview shows follows the fields as they are typed.
  const typed = useWatch({ control: form.control })
  const tags = useWatch({ control: form.control, name: 'tags' }) ?? []
  const sectorIds = useWatch({ control: form.control, name: 'sectorIds' }) ?? []
  const serviceIds = useWatch({ control: form.control, name: 'serviceIds' }) ?? []

  // Each opening, and each other row opened, starts on the Arabic tab. Adjusted while rendering: setting state inside an
  // effect would draw the dialog twice.
  const openingKey = open ? (currentRow?.id ?? 'new') : null
  const [shownKey, setShownKey] = useState(openingKey)
  if (shownKey !== openingKey) {
    setShownKey(openingKey)
    if (open) setLang('ar')
  }

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(currentRow))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentRow])

  // One request per click burst: a double-click used to send two updates (ADM-30).
  const onSubmit = useSingleFlight(async (values: NewsFormModel) => {
    if (!maySave) return
    try {
      if (isEdit && currentRow) {
        await updateNews.mutateAsync({ id: currentRow.id, data: values })
      } else {
        await createNews.mutateAsync(values)
      }
      onOpenChange(false)
    } catch (err) {
      // The mutation hook shows the message; this also marks the field it is about, e.g. a duplicate slug (ADM-39).
      applyServerFieldErrors(err, form.setError, (name) => name.split('.')[0] in form.getValues())
    }
  })

  const [confirmClose, setConfirmClose] = useState(false)
  useUnsavedChanges(open && form.formState.isDirty)
  const isLoading = createNews.isPending || updateNews.isPending
  const uploading = useUploading()

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(state) => {
          if (isLoading) return
          // ADM-14: Escape, a click outside or Close used to throw the whole draft away.
          if (!state && form.formState.isDirty) {
            setConfirmClose(true)
            return
          }
          onOpenChange(state)
        }}
      >
        <DialogContent className='sm:max-w-3xl'>
          <DialogHeader className='text-start'>
            <DialogTitle>{isEdit ? tr('Edit article') : tr('Add article')}</DialogTitle>
            <DialogDescription>
              {tr('Manage bilingual CPA articles, categories, authors, and SEO metadata.')}
            </DialogDescription>
          </DialogHeader>
          <div className='max-h-[70vh] overflow-y-auto px-0.5 py-1'>
            {!maySave && <PublishNote />}
            {maySave && !access.publish && <PublishNote kind='draft' />}
            <Form {...form}>
              <form
                id='news-form'
                onSubmit={form.handleSubmit(onSubmit, () => {
                  setLang('ar')
                  toast.error(tr('Not saved: some fields need attention.'))
                })}
                className='flex flex-col gap-4'
              >
                <LanguageTabs value={lang} onValueChange={setLang} />

              <SearchSnippetPreview
                title={typed.metaTitle?.[lang] || typed.title?.[lang] || ''}
                description={typed.metaDescription?.[lang] || typed.excerpt?.[lang] || ''}
                slug={typed.slug || ''}
                pathPrefix='articles'
                lang={lang}
                noindex={typed.noindex}
              />

                {LANGUAGES.map((l) => (
                  <div key={l.code} className={l.code === lang ? 'flex flex-col gap-4' : 'hidden'}>
                    <FormField
                      control={form.control}
                      name={`title.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {tr('Title ({label})', { label: l.label })}{' '}{l.code === 'ar' && <span className='text-destructive'>*</span>}
                          </FormLabel>
                          <FormControl>
                            <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder={tr('Article title')} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`excerpt.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{tr('Excerpt ({label})', { label: l.label })}</FormLabel>
                          <FormControl>
                            <Textarea
                              dir={l.code === 'ar' ? 'rtl' : 'ltr'}
                              rows={2}
                              placeholder={tr('Short summary shown on listing pages')}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`body.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{tr('Body ({label})', { label: l.label })}</FormLabel>
                          <FormControl>
                            <RichTextEditor
                              value={field.value}
                              onChange={field.onChange}
                              language={l.code}
                              disabled={isLoading}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className='rounded-md border p-3'>
                      <p className='mb-2 text-xs font-medium text-muted-foreground'>{tr('SEO ({label})', { label: l.label })}</p>
                      <div className='flex flex-col gap-3'>
                        <FormField
                          control={form.control}
                          name={`metaTitle.${l.code}`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{tr('Meta title')}</FormLabel>
                              <FormControl>
                                <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`metaDescription.${l.code}`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{tr('Meta description')}</FormLabel>
                              <FormControl>
                                <Textarea dir={l.code === 'ar' ? 'rtl' : 'ltr'} rows={2} {...field} />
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
                              <FormLabel>{tr('Keywords')}</FormLabel>
                              <FormControl>
                                <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder={tr('comma, separated')} {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  <FormField
                    control={form.control}
                    name='slug'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Slug')}</FormLabel>
                        <FormControl>
                          <Input placeholder={tr('auto-generated from title')} {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='categoryId'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Category')}</FormLabel>
                        <Select value={field.value ?? ''} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue placeholder={tr('Select category')} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id}>
                                  {pickText(cat.name) || cat.slug}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='authorId'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Author')}</FormLabel>
                        <Select value={field.value ?? ''} onValueChange={(v) => field.onChange(v || null)}>
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue placeholder={tr('Select author')} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectGroup>
                              {authors.map((auth) => (
                                <SelectItem key={auth.id} value={auth.id}>
                                  {pickText(auth.name)}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='readingMinutes'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Reading minutes (optional)')}</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={1}
                            placeholder={tr('Auto-calculated if empty')}
                            value={field.value ?? ''}
                            onChange={(e) =>
                              field.onChange(e.target.value ? Number(e.target.value) : null)
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='publishedAt'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Publish date (optional)')}</FormLabel>
                        <FormControl>
                          <PublishDateInput value={field.value} onChange={field.onChange} />
                        </FormControl>
                        <p className='text-xs text-muted-foreground'>{tr('Empty means the day it is published. A future date keeps it hidden until then.')}</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='ogImage'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{tr('Custom Open Graph image URL')}</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={tr('https://...')}
                            value={ogImageUrl(field.value)}
                            onChange={(e) => field.onChange(e.target.value)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <TagRows
                  rows={tags}
                  language={lang}
                  onChange={(next) => form.setValue('tags', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })}
                  errorFor={(index) => form.formState.errors.tags?.[index]?.ar?.message}
                />
                <RelatedChecklist
                  title={tr('Related sectors')}
                  help={tr('The article is listed under these sectors; a sector links to its articles once it has one.')}
                  options={linkOptions(sectors.data?.items as never)}
                  isLoading={sectors.isLoading}
                  loadError={sectors.isError}
                  selected={sectorIds}
                  onChange={(next) => form.setValue('sectorIds', next, { shouldDirty: true })}
                />
                <RelatedChecklist
                  title={tr('Related services')}
                  help={tr('Named on a case-story card that has no excerpt.')}
                  options={linkOptions(services.data?.items as never)}
                  isLoading={services.isLoading}
                  loadError={services.isError}
                  selected={serviceIds}
                  onChange={(next) => form.setValue('serviceIds', next, { shouldDirty: true })}
                />

                <div className='flex flex-wrap items-center gap-8'>
                  <FormField
                    control={form.control}
                    name='noindex'
                    render={({ field }) => (
                      <FormItem className='flex flex-row items-center gap-2'>
                        <FormLabel className='mb-0'>{tr('noindex (hide from search)')}</FormLabel>
                        <FormControl>
                          <Switch checked={field.value ?? false} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name='thumbnail'
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <ImageInput
                        label={tr('Cover image')}
                        name='thumbnail'
                        value={coverImageForInput(field.value)}
                        error={fieldState.error?.message}
                        // An empty string, not null, is how a removed cover is stored.
                        onChange={(image) => field.onChange(image ?? '')}
                      />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name='pageImage'
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <ImageInput
                        label={tr('Picture on the article page (optional; the cover is used when empty)')}
                        name='pageImage'
                        value={coverImageForInput(field.value)}
                        error={fieldState.error?.message}
                        onChange={(image) => field.onChange(image ?? '')}
                      />
                    </FormItem>
                  )}
                />

                <div className='flex flex-wrap items-center gap-8'>
                  {access.publish && (
                    <FormField
                      control={form.control}
                      name='isPublished'
                      render={({ field }) => (
                        <FormItem className='flex flex-row items-center gap-2'>
                          <FormLabel className='mb-0'>{tr('Published')}</FormLabel>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}
                  <FormField
                    control={form.control}
                    name='isFeatured'
                    render={({ field }) => (
                      <FormItem className='flex flex-row items-center gap-2'>
                        <FormLabel className='mb-0'>{tr('Featured')}</FormLabel>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name='tocEnabled'
                    render={({ field }) => (
                      <FormItem className='flex flex-row items-center gap-2'>
                        <FormLabel className='mb-0'>{tr('Table of contents')}</FormLabel>
                        <FormControl>
                          <Switch checked={field.value ?? true} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </form>
            </Form>
          </div>
          <DialogFooter>
            {maySave && (
              <Button type='submit' form='news-form' disabled={isLoading || uploading}>
                {isLoading && <Loader2 className='size-4 animate-spin' />}
                {isLoading ? tr('Saving...') : tr('Save changes')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={tr('Discard unsaved changes?')}
        desc={tr('This article has changes that are not saved. Closing the window throws them away.')}
        cancelBtnText={tr('Keep editing')}
        confirmText={tr('Discard changes')}
        destructive
        handleConfirm={() => {
          setConfirmClose(false)
          form.reset()
          onOpenChange(false)
        }}
      />
    </>
  )
}
