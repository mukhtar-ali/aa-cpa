import { tr } from '@/i18n/tr'
import { PageShell } from '@/components/layout/page-shell'
import { getRouteApi } from '@tanstack/react-router'
import { LoadError } from '@/components/load-error'
import { TableSkeleton } from '@/components/table-skeleton'
import { UsersDialogs } from './components/users-dialogs'
import { UsersPrimaryButtons } from './components/users-primary-buttons'
import { UsersProvider } from './components/users-provider'
import { UsersTable } from './components/users-table'
import { useUsers } from './hooks/use-users'

const route = getRouteApi('/_authenticated/users/')

export function Users() {
  const search = route.useSearch()
  const navigate = route.useNavigate()

  const page = (search.page as number) ?? 1
  const pageSize = (search.pageSize as number) ?? 10

  const searchText = (search.search as string | undefined)?.trim() || undefined
  const { data, isLoading, error, refetch } = useUsers(page, pageSize, searchText)

  const users = data?.items ?? []

  return (
    <UsersProvider>
      <PageShell title={tr('Users')} description={tr('Manage your users and their roles here.')} actions={<>
          <UsersPrimaryButtons />
</>}>
        {isLoading ? (
          <TableSkeleton columnCount={4} />
        ) : error ? (
          <LoadError error={error} onRetry={() => void refetch()} />
        ) : (
          <UsersTable
            data={users}
            search={search as Record<string, unknown>}
            navigate={navigate}
            pageCount={data?.totalPages ?? 1}
          />
        )}
      </PageShell>

      <UsersDialogs />
    </UsersProvider>
  )
}
