import { PermissionEnum, SectorFormSchema, SectorsPageSectionSchema, SeoPage, type SectorAdmin } from '@repo/shared'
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
  const t = useT()
  const services = useServiceOptions()
  return (
    <PageShell title='Sectors' description='The industries the firm serves and the page that lists them.'>
      <Tabs defaultValue='list'>
        <TabsList>
          <TabsTrigger value='list'>Sectors</TabsTrigger>
          <TabsTrigger value='page'>Listing page</TabsTrigger>
          <TabsTrigger value='seo'>SEO</TabsTrigger>
        </TabsList>
        <TabsContent keepMounted value='list' className='mt-4 max-w-3xl'>
          <ResourceManager
            noun='sector'
            queryKey='admin-sectors'
            fields={sectorFields(services)}
            schema={SectorFormSchema}
            list={listSectors}
            create={createAdminSector}
            update={updateAdminSector}
            remove={deleteAdminSector}
            itemTitle={(sector) => sector.title?.ar || sector.title?.en}
            itemDetail={(sector) => `/sectors/${sector.slug}`}
            itemActions={(sector) => <PreviewButton kind='sector' slug={sector.slug} />}
            reorder={{ title: t('reorder.titles.sectors'), permission: PermissionEnum.AdminPortalSectorsUpdate, save: reorderAdminSectors }}
          />
        </TabsContent>
        <TabsContent keepMounted value='page' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-sectors' fields={sectorsPageFields} schema={SectorsPageSectionSchema} />
        </TabsContent>
        <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
          <PageSeoForm pageKey={SeoPage.Sectors} />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
