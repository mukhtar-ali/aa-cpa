import { SectorFormSchema, SectorsPageSectionSchema, type SectorAdmin } from '@repo/shared'
import { ResourceManager, SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { sectorFields, sectorsPageFields } from '@/features/content/fields'
import { PreviewButton } from '@/features/content/preview-button'
import { useServiceOptions } from '@/features/content/use-options'
import { unwrapList } from '@/lib/api-error'
import { createAdminSector, deleteAdminSector, getAdminSectors, updateAdminSector } from '@/lib/sectors-api'

const listSectors = async () => unwrapList<SectorAdmin>(await getAdminSectors({ limit: 100 }))

export function Sectors() {
  const services = useServiceOptions()
  return (
    <PageShell title='Sectors' description='The industries the firm serves and the page that lists them.'>
      <Tabs defaultValue='list'>
        <TabsList>
          <TabsTrigger value='list'>Sectors</TabsTrigger>
          <TabsTrigger value='page'>Listing page</TabsTrigger>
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
          />
        </TabsContent>
        <TabsContent keepMounted value='page' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-sectors' fields={sectorsPageFields} schema={SectorsPageSectionSchema} />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
