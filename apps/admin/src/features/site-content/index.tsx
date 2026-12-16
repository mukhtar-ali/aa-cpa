import { pickText, tr } from '@/i18n/tr'
import {
  ClientLogoFormSchema,
  CredentialFormSchema,
  FaqItemFormSchema,
  LegalPageSectionSchema,
  OfficeFormSchema,
  PermissionEnum,
  SeoPage,
  SiteChromeSectionSchema,
  TestimonialFormSchema,
} from '@repo/shared'
import { ResourceManager, SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  clientLogoFields,
  credentialFields,
  faqFields,
  legalPageFields,
  officeFields,
  siteChromeFields,
  testimonialFields,
} from '@/features/content/fields'
import { useServiceOptions } from '@/features/content/use-options'
import * as api from '@/lib/reference-api'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useT } from '@/i18n/use-t'

const LEGAL = [
  { type: 'legal-privacy', label: tr('Privacy'), seoKey: SeoPage.Privacy },
  { type: 'legal-terms', label: tr('Terms'), seoKey: SeoPage.Terms },
  { type: 'legal-accessibility', label: tr('Accessibility'), seoKey: SeoPage.Accessibility },
] as const

const listFaqs = () => api.getAdminFaqs()

/** FAQs are listed per page; questions of the service scope per service. */
const faqPage = (faq: { scope: string; serviceId?: string | null }) => (faq.scope === 'service' ? `service:${faq.serviceId ?? ''}` : faq.scope)

export function SiteContent() {
  const t = useT()
  // Two areas share this screen: the reference lists, and the header, footer and legal pages.
  const showLists = useHasPermission(PermissionEnum.AdminPortalSiteContentView)
  const showPages = useHasPermission(PermissionEnum.AdminPortalPagesView)
  const canEditSeo = useHasPermission(PermissionEnum.AdminPortalPageSeoUpdate)
  const services = useServiceOptions()
  const faqPageLabel = (page: string) => {
    if (!page.startsWith('service:')) return page === 'contact' ? t('reorder.faqScopes.contact') : t('reorder.faqScopes.global')
    const id = page.slice('service:'.length)
    return t('reorder.faqScopes.service', { name: services.find((option) => option.value === id)?.label ?? id })
  }
  return (
    <PageShell title={tr('Site content & references')} description={tr('Offices, questions, proof points, the header and footer, and the legal pages.')}>
      <Tabs defaultValue={showLists ? 'offices' : 'chrome'}>
        <TabsList className='h-auto flex-wrap'>
          {showLists && <TabsTrigger value='offices'>{tr('Offices')}</TabsTrigger>}
          {showLists && <TabsTrigger value='faqs'>{tr('FAQs')}</TabsTrigger>}
          {showLists && <TabsTrigger value='testimonials'>{tr('Testimonials')}</TabsTrigger>}
          {showLists && <TabsTrigger value='logos'>{tr('Client logos')}</TabsTrigger>}
          {showLists && <TabsTrigger value='credentials'>{tr('Credentials')}</TabsTrigger>}
          {showPages && <TabsTrigger value='chrome'>{tr('Header & footer')}</TabsTrigger>}
          {showPages && <TabsTrigger value='legal'>{tr('Legal pages')}</TabsTrigger>}
        </TabsList>

        {showLists && (
          <>
            <TabsContent keepMounted value='offices' className='mt-4 max-w-3xl'>
              <ResourceManager area='site_content' noun='office' queryKey='admin-offices' fields={officeFields} schema={OfficeFormSchema}
                list={api.getAdminOffices} create={api.createAdminOffice} update={api.updateAdminOffice} remove={api.deleteAdminOffice}
                itemTitle={(office) => pickText(office.city)} itemDetail={(office) => pickText(office.address)}
                reorder={{ title: t('reorder.titles.offices'), save: api.reorderAdminOffices }} />
            </TabsContent>
            <TabsContent keepMounted value='faqs' className='mt-4 max-w-3xl'>
              <ResourceManager area='site_content' noun='question' queryKey='admin-faqs' fields={faqFields(services)} schema={FaqItemFormSchema}
                list={listFaqs} create={api.createAdminFaq} update={api.updateAdminFaq} remove={api.deleteAdminFaq}
                itemTitle={(faq) => pickText(faq.question)} itemDetail={(faq) => tr('Shown on: {scope}', { scope: faqPageLabel(faqPage(faq)) })}
                reorder={{ title: t('reorder.titles.faqs'), save: api.reorderAdminFaqs, scopeOf: faqPage, scopeLabel: faqPageLabel }} />
            </TabsContent>
            <TabsContent keepMounted value='testimonials' className='mt-4 max-w-3xl'>
              <ResourceManager area='site_content' noun='testimonial' queryKey='admin-testimonials' fields={testimonialFields} schema={TestimonialFormSchema}
                list={api.getAdminTestimonials} create={api.createAdminTestimonial} update={api.updateAdminTestimonial} remove={api.deleteAdminTestimonial}
                itemTitle={(item) => pickText(item.name)} itemDetail={(item) => pickText(item.quote)}
                reorder={{ title: t('reorder.titles.testimonials'), save: api.reorderAdminTestimonials }} />
            </TabsContent>
            <TabsContent keepMounted value='logos' className='mt-4 max-w-3xl'>
              <ResourceManager area='site_content' noun='client logo' queryKey='admin-client-logos' fields={clientLogoFields} schema={ClientLogoFormSchema}
                list={api.getAdminClientLogos} create={api.createAdminClientLogo} update={api.updateAdminClientLogo} remove={api.deleteAdminClientLogo}
                itemTitle={(logo) => logo.name}
                reorder={{ title: t('reorder.titles.clientLogos'), save: api.reorderAdminClientLogos, scopeOf: (logo) => String(logo.row ?? 1), scopeLabel: (row) => t('reorder.logoRow', { row: Number(row) }) }} />
            </TabsContent>
            <TabsContent keepMounted value='credentials' className='mt-4 max-w-3xl'>
              <ResourceManager area='site_content' noun='credential' queryKey='admin-credentials' fields={credentialFields} schema={CredentialFormSchema}
                list={api.getAdminCredentials} create={api.createAdminCredential} update={api.updateAdminCredential} remove={api.deleteAdminCredential}
                itemTitle={(item) => pickText(item.name)}
                reorder={{ title: t('reorder.titles.credentials'), save: api.reorderAdminCredentials }} />
            </TabsContent>
          </>
        )}
        {showPages && (
          <>
            <TabsContent keepMounted value='chrome' className='mt-4 max-w-3xl'>
              <SectionEditor type='site-chrome' fields={siteChromeFields} schema={SiteChromeSectionSchema} />
            </TabsContent>
            <TabsContent keepMounted value='legal' className='mt-4 max-w-3xl'>
              <Tabs defaultValue={LEGAL[0].type}>
                <TabsList>
                  {LEGAL.map((page) => (
                    <TabsTrigger key={page.type} value={page.type}>{page.label}</TabsTrigger>
                  ))}
                </TabsList>
                {LEGAL.map((page) => (
                  <TabsContent keepMounted key={page.type} value={page.type} className='mt-4 flex flex-col gap-6'>
                    <SectionEditor type={page.type} fields={legalPageFields} schema={LegalPageSectionSchema} initial={{ version: '1.0' }} />
                    {canEditSeo && (
                      <>
                        <Separator />
                        <div className='flex flex-col gap-4'>
                          <h3 className='text-sm font-medium'>{tr('SEO')}</h3>
                          <PageSeoForm pageKey={page.seoKey} />
                        </div>
                      </>
                    )}
                  </TabsContent>
                ))}
              </Tabs>
            </TabsContent>
          </>
        )}
      </Tabs>
    </PageShell>
  )
}
