import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { getRouteApi } from '@tanstack/react-router'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Search } from '@/components/search'
import { PageHeader } from '@/components/layout/page-header'
import { LoadError } from '@/components/load-error'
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
  // The listing page's words and its SEO are their own areas; without them a tab would only show an error.
  const pages = useAreaAccess('pages')
  const showPageTab = pages.view || pages.update
  const showSeoTab = useAreaAccess('page_seo').view
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const tab = search.tab ?? 'list'
  const page = search.page ?? 1
  const pageSize = search.pageSize ?? 20

  const searchText = search.search?.trim() || undefined
  const { data, isLoading, error, refetch } = useNews({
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
        <PageHeader title={tr('Articles & insights')} description={data ? tr('{count} total', { count: data.totalCount }) : tr('Manage articles and insights.')}>
          {tab === 'list' && <NewsPrimaryButtons />}
        </PageHeader>
        <Tabs value={tab} onValueChange={(value) => navigate({ search: { tab: value as 'list' | 'page' | 'seo' } })}>
          <TabsList>
            <TabsTrigger value='list'>{tr('Articles')}</TabsTrigger>
            {showPageTab && <TabsTrigger value='page'>{tr('Listing page')}</TabsTrigger>}
            {showSeoTab && <TabsTrigger value='seo'>{tr('SEO')}</TabsTrigger>}
          </TabsList>

          <TabsContent keepMounted value='list' className='mt-4'>
              {isLoading ? (
                <TableSkeleton columnCount={4} />
              ) : error ? (
                <LoadError error={error} onRetry={() => void refetch()} />
              ) : (
                <NewsTable
                  data={items}
                  search={search as Record<string, unknown>}
                  navigate={navigate}
                  pageCount={data?.totalPages ?? 1}
                />
              )}
          </TabsContent>

          {showPageTab && (
            <TabsContent keepMounted value='page' className='mt-4 max-w-3xl'>
              <SectionEditor type='page-articles' fields={articlesPageFields} schema={ArticlesPageSectionSchema} />
            </TabsContent>
          )}

          {showSeoTab && (
            <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
              <PageSeoForm pageKey={SeoPage.Articles} />
            </TabsContent>
          )}
        </Tabs>
      </Main>

      <NewsDialogs />
    </NewsProvider>
  )
}
