import { HomePageSectionSchema, SeoPage } from '@repo/shared'
import { SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { homePageFields } from '@/features/content/fields'

export function Home() {
  return (
    <PageShell title='Home Page' description='Manage the content shown on this public page.'>
      <Tabs defaultValue='content'>
        <TabsList>
          <TabsTrigger value='content'>Content</TabsTrigger>
          <TabsTrigger value='seo'>SEO</TabsTrigger>
        </TabsList>
        <TabsContent keepMounted value='content' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-home' fields={homePageFields} schema={HomePageSectionSchema} />
        </TabsContent>
        <TabsContent keepMounted value='seo' className='mt-4 max-w-2xl'>
          <PageSeoForm pageKey={SeoPage.Home} />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
