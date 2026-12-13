import { tr } from '@/i18n/tr'
import { ContactPageSectionSchema, PermissionEnum, SeoPage } from '@repo/shared'
import { SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { useHasPermission } from '@/hooks/use-has-permission'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { contactPageFields } from '@/features/content/fields'

export function ContactPage() {
  // Page SEO is its own permission; without it the tab would only show an error.
  const canEditSeo = useHasPermission(PermissionEnum.AdminPortalPageSeoUpdate)
  return (
    <PageShell title={tr('Contact page')} description={tr('Manage the content shown on this public page.')}>
      <Tabs defaultValue='content'>
        <TabsList>
          <TabsTrigger value='content'>{tr('Content')}</TabsTrigger>
          {canEditSeo && <TabsTrigger value='seo'>{tr('SEO')}</TabsTrigger>}
        </TabsList>
        <TabsContent keepMounted value='content' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-contact' fields={contactPageFields} schema={ContactPageSectionSchema} />
        </TabsContent>
        {canEditSeo && (
          <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
            <PageSeoForm pageKey={SeoPage.Contact} />
          </TabsContent>
        )}
      </Tabs>
    </PageShell>
  )
}
