import { pickText, tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { SectorFormSchema, SectorsPageSectionSchema, SeoPage, type SectorAdmin } from '@repo/shared'
import { ResourceManager, SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { sectorFields, sectorsPageFields } from '@/features/content/fields'
import { PreviewButton } from '@/features/content/preview-button'
import { useServiceOptions } from '@/features/content/use-options'
import { unwrapList } from '@/lib/api-error'
import { createAdminSector, deleteAdminSector, getAdminSectors, reorderAdminSectors, updateAdminSector } from '@/lib/sectors-api'
import { useT } from '@/i18n/use-t'

const listSectors = async () => unwrapList<SectorAdmin>(await getAdminSectors({ limit: 100 }))

export function Sectors() {
  // The listing page's words and its SEO are their own areas; without them a tab would only show an error.
  const pages = useAreaAccess('pages')
  const showPageTab = pages.view || pages.update
  const showSeoTab = useAreaAccess('page_seo').view
  const t = useT()
  const services = useServiceOptions()
  return (
    <PageShell title={tr('Sectors')} description={tr('The industries the firm serves and the page that lists them.')}>
      <Tabs defaultValue='list'>
        <TabsList>
          <TabsTrigger value='list'>{tr('Sectors')}</TabsTrigger>
          {showPageTab && <TabsTrigger value='page'>{tr('Listing page')}</TabsTrigger>}
          {showSeoTab && <TabsTrigger value='seo'>{tr('SEO')}</TabsTrigger>}
        </TabsList>
        <TabsContent keepMounted value='list' className='mt-4 max-w-3xl'>
          <ResourceManager
            noun='sector'
            area='sectors'
            queryKey='admin-sectors'
            fields={sectorFields(services)}
            schema={SectorFormSchema}
            list={listSectors}
            create={createAdminSector}
            update={updateAdminSector}
            remove={deleteAdminSector}
            itemTitle={(sector) => pickText(sector.title)}
            itemDetail={(sector) => `/sectors/${sector.slug}`}
            itemActions={(sector) => <PreviewButton kind='sector' slug={sector.slug} />}
            reorder={{ title: t('reorder.titles.sectors'), save: reorderAdminSectors }}
          />
        </TabsContent>
        {showPageTab && (
          <TabsContent keepMounted value='page' className='mt-4 max-w-3xl'>
            <SectionEditor type='page-sectors' fields={sectorsPageFields} schema={SectorsPageSectionSchema} />
          </TabsContent>
        )}
        {showSeoTab && (
          <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
            <PageSeoForm pageKey={SeoPage.Sectors} />
          </TabsContent>
        )}
      </Tabs>
    </PageShell>
  )
}
