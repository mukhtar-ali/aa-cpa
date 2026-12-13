import { tr } from '@/i18n/tr'
import { HomePageSectionSchema, PermissionEnum, SeoPage } from '@repo/shared'
import { SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { useHasPermission } from '@/hooks/use-has-permission'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { homePageFields } from '@/features/content/fields'

export function Home() {
  // Page SEO is its own permission; without it the tab would only show an error.
  const canEditSeo = useHasPermission(PermissionEnum.AdminPortalPageSeoUpdate)
  return (
    <PageShell title={tr('Home page')} description={tr('Manage the content shown on this public page.')}>
      <Tabs defaultValue='content'>
        <TabsList>
          <TabsTrigger value='content'>{tr('Content')}</TabsTrigger>
          {canEditSeo && <TabsTrigger value='seo'>{tr('SEO')}</TabsTrigger>}
        </TabsList>
        <TabsContent keepMounted value='content' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-home' fields={homePageFields} schema={HomePageSectionSchema} />
        </TabsContent>
        {canEditSeo && (
          <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
            <PageSeoForm pageKey={SeoPage.Home} />
          </TabsContent>
        )}
      </Tabs>
    </PageShell>
  )
}
