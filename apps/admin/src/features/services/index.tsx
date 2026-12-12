import { PermissionEnum, SeoPage, ServiceFormSchema, ServiceSharedSectionSchema, ServicesPageSectionSchema, type ServiceAdmin } from '@repo/shared'
import { ResourceManager, SectionEditor } from '@/components/cms/form'
import { PageShell } from '@/components/layout/page-shell'
import { PageSeoForm } from '@/components/page-seo-form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { serviceFields, serviceSharedFields, servicesPageFields } from '@/features/content/fields'
import { PreviewButton } from '@/features/content/preview-button'
import { useSectorOptions } from '@/features/content/use-options'
import { unwrapList } from '@/lib/api-error'
import { createAdminService, deleteAdminService, getAdminServices, reorderAdminServices, updateAdminService } from '@/lib/services-api'
import { useT } from '@/i18n/use-t'

const listServices = async () => unwrapList<ServiceAdmin>(await getAdminServices({ limit: 100 }))

export function Services() {
  const t = useT()
  const sectors = useSectorOptions()
  return (
    <PageShell title='Services' description='The services the firm offers and the page that lists them.'>
      <Tabs defaultValue='list'>
        <TabsList>
          <TabsTrigger value='list'>Services</TabsTrigger>
          <TabsTrigger value='page'>Listing page</TabsTrigger>
          <TabsTrigger value='shared'>Service page cards</TabsTrigger>
          <TabsTrigger value='seo'>SEO</TabsTrigger>
        </TabsList>
        <TabsContent keepMounted value='list' className='mt-4 max-w-3xl'>
          <ResourceManager
            noun='service'
            queryKey='admin-services'
            fields={serviceFields(sectors)}
            schema={ServiceFormSchema}
            list={listServices}
            create={createAdminService}
            update={updateAdminService}
            remove={deleteAdminService}
            itemTitle={(service) => service.title?.ar || service.title?.en}
            itemDetail={(service) => `/services/${service.slug}`}
            itemActions={(service) => <PreviewButton kind='service' slug={service.slug} />}
            reorder={{ title: t('reorder.titles.services'), permission: PermissionEnum.AdminPortalServicesUpdate, save: reorderAdminServices }}
          />
        </TabsContent>
        <TabsContent keepMounted value='page' className='mt-4 max-w-3xl'>
          <SectionEditor type='page-services' fields={servicesPageFields} schema={ServicesPageSectionSchema} />
        </TabsContent>
        <TabsContent keepMounted value='shared' className='mt-4 max-w-3xl'>
          <SectionEditor type='service-shared' fields={serviceSharedFields} schema={ServiceSharedSectionSchema} />
        </TabsContent>
        <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
          <PageSeoForm pageKey={SeoPage.Services} />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
