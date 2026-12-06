import { getRouteApi } from '@tanstack/react-router'
import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Search } from '@/components/search'
import { PageHeader } from '@/components/layout/page-header'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { ThemeSwitch } from '@/components/theme-switch'
import { TableSkeleton } from '@/components/table-skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SectionEditor } from '@/components/cms/form'
import { articlesPageFields } from '@/features/content/fields'
import { PageSeoForm } from '@/components/page-seo-form'
import { ArticlesPageSectionSchema, SeoPage } from '@repo/shared'
import { NewsDialogs } from './components/news-dialogs'
import { NewsPrimaryButtons } from './components/news-primary-buttons'
import { NewsProvider } from './components/news-provider'
import { NewsTable } from './components/news-table'
import { useNews } from './hooks/use-news'
import { publishedFromStatus, scheduledFromStatus } from '@/lib/table-filters'

const route = getRouteApi('/_authenticated/news/')

export function News() {
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const tab = search.tab ?? 'list'
  const page = search.page ?? 1
  const pageSize = search.pageSize ?? 20

  const searchText = search.search?.trim() || undefined
  const { data, isLoading, error } = useNews({
    pageNumber: page,
    pageSize,
    search: searchText,
    isPublished: publishedFromStatus(search.status),
    scheduled: scheduledFromStatus(search.status),
  })
  const items = data?.items ?? []

  return (
    <NewsProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <PageHeader title='Articles & Insights' description={data ? `${data.totalCount} total` : 'Manage articles and insights.'}>
          {tab === 'list' && <NewsPrimaryButtons />}
        </PageHeader>
        <Tabs value={tab} onValueChange={(value) => navigate({ search: { tab: value as 'list' | 'page' | 'seo' } })}>
          <TabsList>
            <TabsTrigger value='list'>Articles</TabsTrigger>
            <TabsTrigger value='page'>Listing page</TabsTrigger>
            <TabsTrigger value='seo'>SEO</TabsTrigger>
          </TabsList>

          <TabsContent keepMounted value='list' className='mt-4'>
              {isLoading ? (
                <TableSkeleton columnCount={4} />
              ) : error ? (
                <Alert variant='destructive'>
                  <AlertCircle className='h-4 w-4' />
                  <AlertDescription>Failed to load articles. Please try again.</AlertDescription>
                </Alert>
              ) : (
                <NewsTable
                  data={items}
                  search={search as Record<string, unknown>}
                  navigate={navigate}
                  pageCount={data?.totalPages ?? 1}
                />
              )}
          </TabsContent>

          <TabsContent keepMounted value='page' className='mt-4 max-w-2xl'>
            <SectionEditor type='page-articles' fields={articlesPageFields} schema={ArticlesPageSectionSchema} />
          </TabsContent>

          <TabsContent keepMounted value='seo' className='mt-4 max-w-2xl'>
            <PageSeoForm pageKey={SeoPage.News} />
          </TabsContent>
        </Tabs>
      </Main>

      <NewsDialogs />
    </NewsProvider>
  )
}
