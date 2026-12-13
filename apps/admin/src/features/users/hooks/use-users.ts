import { tr } from '@/i18n/tr'
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { AddUserToAdminPortalModel } from '@repo/shared'
import {
  getUsers,
  createUser,
  deleteUser,
  setUserActive,
} from '@/lib/users-api'
import { getRoles, setUserRole } from '@/lib/roles-api'
import { useT } from '@/i18n/use-t'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/lib/api-error'

export function useUsers(page: number = 1, pageSize: number = 10, search?: string) {
  return useQuery({
    queryKey: ['users', page, pageSize, search],
    queryFn: () => getUsers({ pageNumber: page, pageSize, search }),
    // Keep showing the previous page/search while the next one loads: without it a new page or search term
    // has no cached data, so the whole table (including the search box) is replaced by a skeleton.
    placeholderData: keepPreviousData,
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: AddUserToAdminPortalModel) => createUser(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(tr('User created successfully'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to create user')))
    },
  })
}

export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (userId: string) => deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(tr('User deleted successfully'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to delete user')))
    },
  })
}

export function useRoles(enabled: boolean) {
  return useQuery({ queryKey: ['roles'], queryFn: getRoles, enabled })
}

export function useSetUserRole() {
  const queryClient = useQueryClient()
  const t = useT()

  return useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) => setUserRole(userId, roleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      toast.success(t('users.roleSaved'))
    },
    onError: (error) => toast.error(apiErrorMessage(error, t('users.roleFailed'))),
  })
}

export function useSetUserActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      setUserActive(userId, isActive),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      toast.success(variables.isActive ? tr('User activated') : tr('User deactivated'))
    },
    onError: (error) => {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message
      toast.error(message ?? tr('Failed to change the user status'))
    },
  })
}

// ---- Bulk actions -------------------------------------------------------------------------------
// There are no bulk endpoints, so a bulk action runs the single-user call for each selected user and
// reports exactly what happened (these used to be sleep() stubs that always claimed success).

export type BulkResult = {
  succeeded: string[]
  failed: { id: string; message: string }[]
}

const errorMessage = (error: unknown): string =>
  (error as { response?: { data?: { message?: string } } }).response?.data?.message ?? tr('Request failed')

export async function runBulk(
  ids: string[],
  action: (id: string) => Promise<unknown>
): Promise<BulkResult> {
  const settled = await Promise.allSettled(ids.map((id) => action(id)))
  const result: BulkResult = { succeeded: [], failed: [] }
  settled.forEach((outcome, index) => {
    if (outcome.status === 'fulfilled') result.succeeded.push(ids[index])
    else result.failed.push({ id: ids[index], message: errorMessage(outcome.reason) })
  })
  return result
}

/** Shows one toast that says what really happened: all done, partly done (with the reason), or nothing. */
export function reportBulkResult(result: BulkResult, done: (count: number) => string) {
  const total = result.succeeded.length + result.failed.length
  if (result.failed.length === 0) {
    toast.success(done(result.succeeded.length))
  } else if (result.succeeded.length === 0) {
    toast.error(tr('Could not change any of the {count} users: {message}', { count: total, message: result.failed[0].message }))
  } else {
    toast.warning(
      tr('{done} of {total}. {failed} failed: {message}', { done: done(result.succeeded.length), total, failed: result.failed.length, message: result.failed[0].message })
    )
  }
}

export function useBulkDeleteUsers() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userIds: string[]) => runBulk(userIds, deleteUser),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      reportBulkResult(result, (count) => (count === 1 ? tr('Deleted 1 user') : tr('Deleted {count} users', { count })))
    },
  })
}

export function useBulkSetUserActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userIds, isActive }: { userIds: string[]; isActive: boolean }) =>
      runBulk(userIds, (id) => setUserActive(id, isActive)),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      reportBulkResult(result, (count) => {
        if (variables.isActive) return count === 1 ? tr('Activated 1 user') : tr('Activated {count} users', { count })
        return count === 1 ? tr('Deactivated 1 user') : tr('Deactivated {count} users', { count })
      })
    },
  })
}
