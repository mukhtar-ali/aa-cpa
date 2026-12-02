import {
  ClientLogoFormSchema,
  CredentialFormSchema,
  FaqItemFormSchema,
  LegalPageSectionSchema,
  OfficeFormSchema,
  SiteChromeSectionSchema,
  TestimonialFormSchema,
} from '@repo/shared'
import { ResourceManager, SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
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

const LEGAL = [
  { type: 'legal-privacy', label: 'Privacy' },
  { type: 'legal-terms', label: 'Terms' },
  { type: 'legal-accessibility', label: 'Accessibility' },
] as const

const listFaqs = () => api.getAdminFaqs()

export function SiteContent() {
  const services = useServiceOptions()
  return (
    <PageShell title='Site Content & References' description='Offices, questions, proof points, the header and footer, and the legal pages.'>
      <Tabs defaultValue='offices'>
        <TabsList className='h-auto flex-wrap'>
          <TabsTrigger value='offices'>Offices</TabsTrigger>
          <TabsTrigger value='faqs'>FAQs</TabsTrigger>
          <TabsTrigger value='testimonials'>Testimonials</TabsTrigger>
          <TabsTrigger value='logos'>Client logos</TabsTrigger>
          <TabsTrigger value='credentials'>Credentials</TabsTrigger>
          <TabsTrigger value='chrome'>Header &amp; footer</TabsTrigger>
          <TabsTrigger value='legal'>Legal pages</TabsTrigger>
        </TabsList>

        <TabsContent keepMounted value='offices' className='mt-4 max-w-3xl'>
          <ResourceManager noun='office' queryKey='admin-offices' fields={officeFields} schema={OfficeFormSchema}
            list={api.getAdminOffices} create={api.createAdminOffice} update={api.updateAdminOffice} remove={api.deleteAdminOffice}
            itemTitle={(office) => office.city?.ar || office.city?.en} itemDetail={(office) => office.address?.ar || office.address?.en || ''} />
        </TabsContent>
        <TabsContent keepMounted value='faqs' className='mt-4 max-w-3xl'>
          <ResourceManager noun='question' queryKey='admin-faqs' fields={faqFields(services)} schema={FaqItemFormSchema}
            list={listFaqs} create={api.createAdminFaq} update={api.updateAdminFaq} remove={api.deleteAdminFaq}
            itemTitle={(faq) => faq.question?.ar || faq.question?.en} itemDetail={(faq) => `Shown on: ${faq.scope}`} />
        </TabsContent>
        <TabsContent keepMounted value='testimonials' className='mt-4 max-w-3xl'>
          <ResourceManager noun='testimonial' queryKey='admin-testimonials' fields={testimonialFields} schema={TestimonialFormSchema}
            list={api.getAdminTestimonials} create={api.createAdminTestimonial} update={api.updateAdminTestimonial} remove={api.deleteAdminTestimonial}
            itemTitle={(item) => item.name?.ar || item.name?.en} itemDetail={(item) => item.quote?.ar || item.quote?.en} />
        </TabsContent>
        <TabsContent keepMounted value='logos' className='mt-4 max-w-3xl'>
          <ResourceManager noun='client logo' queryKey='admin-client-logos' fields={clientLogoFields} schema={ClientLogoFormSchema}
            list={api.getAdminClientLogos} create={api.createAdminClientLogo} update={api.updateAdminClientLogo} remove={api.deleteAdminClientLogo}
            itemTitle={(logo) => logo.name} />
        </TabsContent>
        <TabsContent keepMounted value='credentials' className='mt-4 max-w-3xl'>
          <ResourceManager noun='credential' queryKey='admin-credentials' fields={credentialFields} schema={CredentialFormSchema}
            list={api.getAdminCredentials} create={api.createAdminCredential} update={api.updateAdminCredential} remove={api.deleteAdminCredential}
            itemTitle={(item) => item.name?.ar || item.name?.en} />
        </TabsContent>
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
              <TabsContent keepMounted key={page.type} value={page.type} className='mt-4'>
                <SectionEditor type={page.type} fields={legalPageFields} schema={LegalPageSectionSchema} initial={{ version: '1.0' }} />
              </TabsContent>
            ))}
          </Tabs>
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
