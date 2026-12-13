import { tr } from '@/i18n/tr'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiErrorMessage } from '@/lib/api-error'
import type { JobApplicationModel, PaginatorModel } from '@repo/shared'
import {
  addAdminApplicationNote,
  deleteJobApplication,
  getAdminApplicationById,
  getAdminApplications,
  updateAdminApplication,
  type ApplicationFilters,
} from '@/lib/careers-api'

/** The admin applications list (applications.view). `enabled` is false for users without that permission. */
export function useJobApplications(query: ApplicationFilters & { pageNumber: number; pageSize: number }, enabled = true) {
  return useQuery<PaginatorModel<JobApplicationModel>>({
    queryKey: ['job-applications', query],
    queryFn: () => getAdminApplications(query),
    enabled,
    // Keep showing the previous page/search while the next one loads: without it a new page or search term
    // has no cached data, so the whole table (including the search box) is replaced by a skeleton.
    placeholderData: keepPreviousData,
  })
}

/** Notes (with authors), assignee and consent for one application, loaded when its details are opened. */
export function useJobApplication(id: string, enabled: boolean) {
  return useQuery({ queryKey: ['job-application', id], queryFn: () => getAdminApplicationById(id), enabled })
}

function useRefreshApplications() {
  const queryClient = useQueryClient()
  return (id?: string) => {
    void queryClient.invalidateQueries({ queryKey: ['job-applications'] })
    if (id) void queryClient.invalidateQueries({ queryKey: ['job-application', id] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

/** Status (only allowed moves) or assignee. */
export function useUpdateJobApplication() {
  const refresh = useRefreshApplications()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status?: string; assignedToId?: string | null } }) =>
      updateAdminApplication(id, data),
    onSuccess: (_data, { id, data }) => {
      refresh(id)
      toast.success(data.status ? tr('Application status updated') : tr('Assignment saved'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to update the application')))
    },
  })
}

export function useAddJobApplicationNote() {
  const refresh = useRefreshApplications()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => addAdminApplicationNote(id, body),
    onSuccess: (_data, { id }) => {
      refresh(id)
      toast.success(tr('Note added'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Could not add the note')))
    },
  })
}

export function useDeleteJobApplication() {
  const refresh = useRefreshApplications()
  return useMutation({
    mutationFn: (id: string) => deleteJobApplication(id),
    onSuccess: () => {
      refresh()
      toast.success(tr('Application deleted'))
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, tr('Failed to delete application')))
    },
  })
}
