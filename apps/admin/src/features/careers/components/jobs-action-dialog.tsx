import { useAreaAccess } from '@/hooks/use-area-access'
import { PublishNote } from '@/components/publish-note'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { BenefitRows } from '@/components/cms/RowEditors'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useQuery } from '@tanstack/react-query'
import { formResolver } from '@/lib/form-resolver'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { getDefaultJobForm, JobFormSchema, type JobFormModel, type JobModel } from '@repo/shared'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RichTextEditor } from '@/components/rich-text/rich-text-editor'
import { LANGUAGES, LanguageTabs } from '@/components/language-tabs'
import { SearchSnippetPreview } from '@/components/cms/search-snippet-preview'
import { ogImageUrl } from '@/lib/og-image'
import { BilingualField } from '@/components/cms'
import { PublishDateInput } from '@/components/publish-date-input'
import { getAdminJobDepartments, getAdminOffices } from '@/lib/reference-api'
import { useCreateJob, useUpdateJob } from '../hooks/use-jobs'
import { useSingleFlight } from '@/hooks/use-single-flight'
import { applyServerFieldErrors } from '@/lib/server-field-errors'

type JobsActionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: JobModel | null
}

const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full time (دوام كامل)' },
  { value: 'part_time', label: 'Part time (دوام جزئي)' },
  { value: 'contract', label: 'Contract (عقد)' },
  { value: 'internship', label: 'Internship (تدريب)' },
  { value: 'cooperative_training', label: 'Cooperative training (تدريب تعاوني)' },
] as const

function toFormValues(job?: JobModel | null): JobFormModel {
  if (!job) return getDefaultJobForm()
  // The admin list model does not declare every field the form edits (the API returns them); read them loosely.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyJob = job as any
  return {
    title: job.title,
    summary: anyJob.summary ?? anyJob.description ?? { ar: '', en: '' },
    body: job.body,
    location: job.location,
    duration: anyJob.duration ?? { ar: '', en: '' },
    metaTitle: anyJob.metaTitle ?? { ar: '', en: '' },
    metaDescription: anyJob.metaDescription ?? { ar: '', en: '' },
    keywords: anyJob.keywords ?? { ar: '', en: '' },
    departmentId: anyJob.departmentId ?? '',
    officeId: anyJob.officeId ?? null,
    employmentType: job.employmentType,
    experienceMin: anyJob.experienceMin ?? null,
    experienceMax: anyJob.experienceMax ?? null,
    closesAt: anyJob.closesAt ?? null,
    responsibilities: anyJob.responsibilities ?? [],
    requirements: anyJob.requirements ?? [],
    benefits: anyJob.benefits ?? [],
    order: anyJob.order ?? 0,
    isPublished: job.isPublished,
    publishedAt: anyJob.publishedAt ?? null,
    ogImage: ogImageUrl(anyJob.ogImage),
    noindex: anyJob.noindex ?? false,
    slug: job.slug,
  }
}

export function JobsActionDialog({ open, onOpenChange, currentRow }: JobsActionDialogProps) {
  const isEdit = !!currentRow
  const access = useAreaAccess('careers')
  // Something already on the website can only be saved with Publish; without it new work stays a draft.
  const maySave = access.canChange(currentRow?.isPublished)
  const createJob = useCreateJob()
  const updateJob = useUpdateJob()
  const [lang, setLang] = useState<'en' | 'ar'>('ar')

  const { data: departments = [] } = useQuery({
    queryKey: ['admin-job-departments'],
    queryFn: getAdminJobDepartments,
    enabled: open,
  })

  const { data: offices = [] } = useQuery({
    queryKey: ['admin-offices'],
    queryFn: getAdminOffices,
    enabled: open,
  })

  const form = useForm<JobFormModel>({
    resolver: formResolver(JobFormSchema),
    defaultValues: toFormValues(currentRow),
  })

  useEffect(() => {
    if (open) {
      form.reset(toFormValues(currentRow))
      setLang('ar')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentRow])

  const onSubmit = useSingleFlight(async (values: JobFormModel) => {
    if (!maySave) return
    try {
      if (isEdit && currentRow) {
        await updateJob.mutateAsync({ id: currentRow.id, data: values })
      } else {
        await createJob.mutateAsync(values)
      }
      onOpenChange(false)
    } catch (err) {
      // The mutation hook shows the message; this also marks the field it is about, e.g. a duplicate slug (ADM-39).
      applyServerFieldErrors(err, form.setError, (name) => name.split('.')[0] in form.getValues())
    }
  })

  const [confirmClose, setConfirmClose] = useState(false)
  useUnsavedChanges(open && form.formState.isDirty)
  const isLoading = createJob.isPending || updateJob.isPending
  const responsibilities = form.watch('responsibilities') ?? []
  const requirements = form.watch('requirements') ?? []
  const benefits = form.watch('benefits') ?? []
  // setValue alone does not mark the form changed, so the unsaved-changes warnings (ADM-14) missed these lists.
  const setList = (name: 'responsibilities' | 'requirements' | 'benefits', value: never) =>
    form.setValue(name, value, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })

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
            <DialogTitle>{isEdit ? 'Edit job posting' : 'Add job posting'}</DialogTitle>
            <DialogDescription>
              Manage bilingual CPA job postings, departments, offices, and closing dates.
            </DialogDescription>
          </DialogHeader>
          <div className='max-h-[70vh] overflow-y-auto px-0.5 py-1'>
            {!maySave && <PublishNote />}
            {maySave && !access.publish && <PublishNote kind='draft' />}
            <Form {...form}>
              <form id='job-form' onSubmit={form.handleSubmit(onSubmit, () => {
                  setLang('ar')
                  toast.error('Not saved: some fields need attention.')
                })} className='space-y-4'>
                <LanguageTabs value={lang} onValueChange={setLang} />

                <SearchSnippetPreview
                  title={form.watch(`metaTitle.${lang}`) || form.watch(`title.${lang}`) || ''}
                  description={form.watch(`metaDescription.${lang}`) || form.watch(`summary.${lang}`) || ''}
                  slug={form.watch('slug') || ''}
                  pathPrefix='careers'
                  lang={lang}
                  noindex={form.watch('noindex')}
                />

                {LANGUAGES.map((l) => (
                  <div key={l.code} className={l.code === lang ? 'space-y-4' : 'hidden'}>
                    <FormField
                      control={form.control}
                      name={`title.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Title ({l.label}) {l.code === 'ar' && <span className='text-destructive'>*</span>}
                          </FormLabel>
                          <FormControl>
                            <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder='Job title' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`location.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Location ({l.label})</FormLabel>
                          <FormControl>
                            <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder='e.g. الرياض / Riyadh' {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`duration.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Duration ({l.label}, optional)</FormLabel>
                          <FormControl>
                            <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder='e.g. ٦ أشهر / 6 months' maxLength={100} {...field} value={field.value ?? ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`summary.${l.code}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Summary ({l.label})</FormLabel>
                          <FormControl>
                            <Textarea
                              dir={l.code === 'ar' ? 'rtl' : 'ltr'}
                              rows={2}
                              placeholder='Shown on listing pages'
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
                          <FormLabel>Full description ({l.label})</FormLabel>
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

                    <div className='rounded-md border p-3 bg-muted/20'>
                      <p className='mb-2 text-xs font-medium text-muted-foreground'>SEO ({l.label})</p>
                      <div className='space-y-3'>
                        <FormField
                          control={form.control}
                          name={`metaTitle.${l.code}`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Meta title</FormLabel>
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
                              <FormLabel>Meta description</FormLabel>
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
                              <FormLabel>Keywords</FormLabel>
                              <FormControl>
                                <Input dir={l.code === 'ar' ? 'rtl' : 'ltr'} placeholder='comma, separated' {...field} />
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
                        <FormLabel>Slug</FormLabel>
                        <FormControl>
                          <Input placeholder='senior-auditor' {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='departmentId'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department *</FormLabel>
                        <Select value={field.value ?? ''} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue placeholder='Select department' />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {departments.map((d) => (
                              <SelectItem key={d.id} value={d.id}>
                                {d.name?.ar || d.name?.en || d.slug}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='officeId'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Office</FormLabel>
                        <Select value={field.value ?? ''} onValueChange={(v) => field.onChange(v || null)}>
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue placeholder='Select office' />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {offices.map((o) => (
                              <SelectItem key={o.id} value={o.id}>
                                {o.city?.ar || o.city?.en}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='employmentType'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employment type</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className='w-full'>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {EMPLOYMENT_TYPES.map((t) => (
                              <SelectItem key={t.value} value={t.value}>
                                {t.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='experienceMin'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Min experience (years)</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={0}
                            value={field.value ?? ''}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='experienceMax'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max experience (years)</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={0}
                            value={field.value ?? ''}
                            onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='closesAt'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Closes at (optional)</FormLabel>
                        <FormControl>
                          <Input
                            type='date'
                            value={
                              field.value
                                ? new Date(field.value as string).toISOString().split('T')[0]
                                : ''
                            }
                            onChange={(e) => field.onChange(e.target.value || null)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name='publishedAt'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Publish date (optional)</FormLabel>
                        <FormControl>
                          <PublishDateInput value={field.value} onChange={field.onChange} />
                        </FormControl>
                        <p className='text-xs text-muted-foreground'>Empty means the day it is published. A future date keeps it hidden until then.</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Responsibilities list */}
                <div className='space-y-2 rounded-lg border p-3'>
                  <div className='flex items-center justify-between'>
                    <FormLabel>Responsibilities ({responsibilities.length})</FormLabel>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={() =>
                        setList('responsibilities', [...responsibilities, { ar: '', en: '' }] as never)
                      }
                    >
                      <Plus className='me-1 h-3.5 w-3.5' />
                      Add responsibility
                    </Button>
                  </div>
                  {responsibilities.map((item, idx) => (
                    <div key={idx} className='flex items-end gap-2'>
                      <div className='flex-1'>
                        <BilingualField
                          name={`resp-${idx}`}
                          label={`Responsibility #${idx + 1}`}
                          activeLanguage={lang}
                          value={item}
                          onChange={(nextVal) => {
                            const next = [...responsibilities]
                            next[idx] = nextVal
                            setList('responsibilities', next as never)
                          }}
                        />
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        aria-label={`Remove responsibility ${idx + 1}`}
                        className='text-destructive'
                        onClick={() =>
                          setList(
                            'responsibilities',
                            responsibilities.filter((_, i) => i !== idx) as never
                          )
                        }
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* Requirements list */}
                <div className='space-y-2 rounded-lg border p-3'>
                  <div className='flex items-center justify-between'>
                    <FormLabel>Requirements ({requirements.length})</FormLabel>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={() =>
                        setList('requirements', [...requirements, { ar: '', en: '' }] as never)
                      }
                    >
                      <Plus className='me-1 h-3.5 w-3.5' />
                      Add requirement
                    </Button>
                  </div>
                  {requirements.map((item, idx) => (
                    <div key={idx} className='flex items-end gap-2'>
                      <div className='flex-1'>
                        <BilingualField
                          name={`req-${idx}`}
                          label={`Requirement #${idx + 1}`}
                          activeLanguage={lang}
                          value={item}
                          onChange={(nextVal) => {
                            const next = [...requirements]
                            next[idx] = nextVal
                            setList('requirements', next as never)
                          }}
                        />
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon'
                        aria-label={`Remove requirement ${idx + 1}`}
                        className='text-destructive'
                        onClick={() =>
                          setList(
                            'requirements',
                            requirements.filter((_, i) => i !== idx) as never
                          )
                        }
                      >
                        <Trash2 className='h-4 w-4' />
                      </Button>
                    </div>
                  ))}
                </div>

                <BenefitRows
                  rows={benefits}
                  language={lang}
                  onChange={(next) => setList('benefits', next as never)}
                  errorFor={(index) => form.formState.errors.benefits?.[index]?.title?.ar?.message}
                />

                <FormField
                  control={form.control}
                  name='ogImage'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Custom Open Graph image URL</FormLabel>
                      <FormControl>
                        <Input
                          placeholder='https://...'
                          value={ogImageUrl(field.value)}
                          onChange={(e) => field.onChange(e.target.value)}
                        />
                      </FormControl>
                      <FormMessage />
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
                          <FormLabel className='mb-0'>Published</FormLabel>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}
                  <FormField
                    control={form.control}
                    name='noindex'
                    render={({ field }) => (
                      <FormItem className='flex flex-row items-center gap-2'>
                        <FormLabel className='mb-0'>noindex (hide from search)</FormLabel>
                        <FormControl>
                          <Switch checked={field.value ?? false} onCheckedChange={field.onChange} />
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
              <Button type='submit' form='job-form' disabled={isLoading}>
                {isLoading && <Loader2 className='me-2 h-4 w-4 animate-spin' />}
                {isLoading ? 'Saving...' : 'Save changes'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title='Discard unsaved changes?'
        desc='This job posting has changes that are not saved. Closing the window throws them away.'
        cancelBtnText='Keep editing'
        confirmText='Discard changes'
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
