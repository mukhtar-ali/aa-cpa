import { tr } from '@/i18n/tr'
import { useState } from 'react'
import { ContentSection } from '../components/content-section'
import { SeoTrackingForm } from '../seo-tracking/seo-tracking-form'
import { PageSeoForm } from '@/components/page-seo-form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export function SettingsSeo() {
  const [activeTab, setActiveTab] = useState<'per-page' | 'site-defaults'>('per-page')

  return (
    <ContentSection
      title={tr('SEO settings')}
      desc={tr('Configure search engine optimization, Open Graph social images, robots directives, and per-page metadata with live Google search snippet previews.')}
    >
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'per-page' | 'site-defaults')} className='gap-8'>
        <TabsList className='grid w-full grid-cols-2 max-w-md'>
          <TabsTrigger value='per-page'>{tr('Per-page SEO')}</TabsTrigger>
          <TabsTrigger value='site-defaults'>{tr('Site defaults & tracking')}</TabsTrigger>
        </TabsList>

        <TabsContent keepMounted value='per-page' className='flex flex-col gap-4'>
          <PageSeoForm />
        </TabsContent>

        <TabsContent keepMounted value='site-defaults' className='flex flex-col gap-4'>
          <SeoTrackingForm section='defaults' />
        </TabsContent>
      </Tabs>
    </ContentSection>
  )
}
