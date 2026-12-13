import { tr } from '@/i18n/tr'
import { useAreaAccess } from '@/hooks/use-area-access'
import { useState } from 'react'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TableSkeleton } from '@/components/table-skeleton'
import { PageSeoForm } from '@/components/page-seo-form'
import { LoadError } from '@/components/load-error'
import { CareersPageSectionSchema, PermissionEnum, SeoPage } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'
import { SectionEditor } from '@/components/cms/form'
import { careersPageFields } from '@/features/content/fields'
import { ServerSidePagination } from '@/components/data-table/server-side-pagination'
import { ApplicationsList } from './components/applications-list'
import { ApplicationsToolbar } from './components/applications-toolbar'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { JobsDialogs } from './components/jobs-dialogs'
import { JobsPrimaryButtons } from './components/jobs-primary-buttons'
import { JobsProvider } from './components/jobs-provider'
import { JobsTable } from './components/jobs-table'
import { useJobApplications } from './hooks/use-job-applications'
import { useJobs } from './hooks/use-jobs'
import { publishedFromStatus, scheduledFromStatus, validFacet } from '@/lib/table-filters'

const route = getRouteApi('/_authenticated/careers/')

export function Careers() {
  // The listing page's words and its SEO are their own areas; without them a tab would only show an error.
  const pages = useAreaAccess('pages')
  const showPageTab = pages.view || pages.update
  const showSeoTab = useAreaAccess('page_seo').view
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const tab = search.tab ?? 'jobs'
  const page = search.page ?? 1
  const pageSize = search.pageSize ?? 20

  const searchText = search.search?.trim() || undefined
  const jobsQuery = useJobs({
    pageNumber: page,
    pageSize,
    search: searchText,
    employmentType: validFacet(search.employmentType, ['full_time', 'part_time', 'contract', 'internship'] as const),
    isPublished: publishedFromStatus(search.status),
    scheduled: scheduledFromStatus(search.status),
  })
  // Applications used to be fetched as a fixed first page of 50, so everyone after that was unreachable.
  const [applicationsPage, setApplicationsPage] = useState(1)
  const [applicationsPageSize, setApplicationsPageSize] = useState(20)
  // Applicants' details and CVs need applications.view; careers.view alone covers job postings only.
  const canViewApplications = useAuthStore((state) =>
    (state.auth.user?.permissions ?? []).includes(PermissionEnum.AdminPortalApplicationsView),
  )
  const [applicationSearch, setApplicationSearch] = useState('')
  const [applicationJob, setApplicationJob] = useState('')
  const [applicationStatus, setApplicationStatus] = useState('')
  const debouncedApplicationSearch = useDebouncedValue(applicationSearch.trim())
  const applicationFilters = {
    q: debouncedApplicationSearch || undefined,
    jobId: applicationJob || undefined,
    status: applicationStatus || undefined,
  }
  const applicationsQuery = useJobApplications(
    {
      ...applicationFilters,
      pageNumber: applicationsPage,
      pageSize: applicationsPageSize,
    },
    canViewApplications,
  )
  const filterApplications = (set: (value: string) => void) => (value: string) => {
    set(value)
    setApplicationsPage(1)
  }
  const applicationsTotal = applicationsQuery.data?.totalCount ?? 0
  const applicationsPages = Math.max(1, applicationsQuery.data?.totalPages ?? 1)

  return (
    <JobsProvider>
      <Header fixed>
        <Search className='me-auto' />
        <ThemeSwitch />
        <ConfigDrawer />
        <ProfileDropdown />
      </Header>

      <Main className='flex flex-1 flex-col gap-4 sm:gap-6'>
        <PageHeader title={tr('Careers')} description={tr('Manage job postings and review applications.')}>
          {tab === 'jobs' && <JobsPrimaryButtons />}
        </PageHeader>

        <Tabs
          value={tab}
          onValueChange={(value) =>
            navigate({ search: { tab: value as 'jobs' | 'applications' | 'page-settings' | 'seo' } })
          }
        >
          <TabsList>
            <TabsTrigger value='jobs'>
              {tr('Job postings')}{' '}{jobsQuery.data ? `(${jobsQuery.data.totalCount})` : ''}
            </TabsTrigger>
            {canViewApplications && (
              <TabsTrigger value='applications'>
                {tr('Applications')}{' '}{applicationsQuery.data ? `(${applicationsQuery.data.totalCount})` : ''}
              </TabsTrigger>
            )}
            {showPageTab && <TabsTrigger value='page-settings'>{tr('Listing page')}</TabsTrigger>}
            {showSeoTab && <TabsTrigger value='seo'>{tr('SEO')}</TabsTrigger>}
          </TabsList>

          <TabsContent keepMounted value='jobs' className='mt-4'>
            {jobsQuery.isLoading ? (
              <TableSkeleton columnCount={4} />
            ) : jobsQuery.error ? (
              <LoadError error={jobsQuery.error} onRetry={() => void jobsQuery.refetch()} />
            ) : (
              <JobsTable
                data={jobsQuery.data?.items ?? []}
                search={search as Record<string, unknown>}
                navigate={navigate}
                pageCount={jobsQuery.data?.totalPages ?? 1}
              />
            )}
          </TabsContent>

          <TabsContent keepMounted value='applications' className='mt-4'>
            {!canViewApplications ? (
              <Alert>
                <AlertCircle className='h-4 w-4' />
                <AlertDescription>{tr('You do not have permission to view applications.')}</AlertDescription>
              </Alert>
            ) : applicationsQuery.error ? (
              <LoadError error={applicationsQuery.error} onRetry={() => void applicationsQuery.refetch()} />
            ) : (
              <>
                <ApplicationsToolbar
                  search={applicationSearch}
                  jobId={applicationJob}
                  status={applicationStatus}
                  applied={applicationFilters}
                  onSearch={filterApplications(setApplicationSearch)}
                  onJob={filterApplications(setApplicationJob)}
                  onStatus={filterApplications(setApplicationStatus)}
                />
                <ApplicationsList
                  view={JSON.stringify([applicationFilters, applicationsPage, applicationsPageSize])}
                  isStale={applicationsQuery.isPlaceholderData}
                  items={applicationsQuery.data?.items ?? []}
                  isLoading={applicationsQuery.isLoading}
                />
                {/* Also shown on an empty page > 1 (e.g. after deleting the last item of the last page) so the
                    user can always navigate back. */}
                {(applicationsTotal > 0 || applicationsPage > 1) && (
                  <ServerSidePagination
                    className='mt-4'
                    currentPage={applicationsPage}
                    totalPages={applicationsPages}
                    total={applicationsTotal}
                    limit={applicationsPageSize}
                    onPageChange={(next) => setApplicationsPage(Math.min(Math.max(1, next), applicationsPages))}
                    onPageSizeChange={(size) => {
                      setApplicationsPageSize(size)
                      setApplicationsPage(1)
                    }}
                  />
                )}
              </>
            )}
          </TabsContent>

          {showPageTab && (
            <TabsContent keepMounted value='page-settings' className='mt-4 max-w-3xl'>
              <SectionEditor type='page-careers' fields={careersPageFields} schema={CareersPageSectionSchema} />
            </TabsContent>
          )}

          {showSeoTab && (
            <TabsContent keepMounted value='seo' className='mt-4 max-w-3xl'>
              <PageSeoForm pageKey={SeoPage.Careers} />
            </TabsContent>
          )}
        </Tabs>
      </Main>

      <JobsDialogs />
    </JobsProvider>
  )
}
