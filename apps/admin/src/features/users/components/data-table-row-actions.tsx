import { tr } from '@/i18n/tr'
import { type Row } from '@tanstack/react-table'
import { ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react'
import { RowAction } from '@/components/row-action'
import { PermissionEnum, type AdminViewUserModel } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'
import { useT } from '@/i18n/use-t'
import { useUsers } from './users-provider'

type DataTableRowActionsProps = {
  row: Row<AdminViewUserModel>
}

export function DataTableRowActions({ row }: DataTableRowActionsProps) {
  const t = useT()
  const { setOpen, setCurrentRow } = useUsers()
  const currentUser = useAuthStore((state) => state.auth.user)
  const permissions = currentUser?.permissions ?? []
  // These only decide what to SHOW; the API enforces the same rules (permission, not yourself,
  // and only users whose permissions are a subset of yours).
  const isSelf = currentUser?.id === row.original.id
  const canChangeRole = !isSelf && permissions.includes(PermissionEnum.AdminPortalUsersUpdate)
  const canToggleActive = !isSelf && permissions.includes(PermissionEnum.AdminPortalUsersActivate)
  const canDelete = !isSelf && permissions.includes(PermissionEnum.AdminPortalUsersDelete)
  const isActive = row.original.isActive !== false

  // Nothing to offer (your own row, or no permission): no buttons at all (ADM-40).
  if (!canChangeRole && !canToggleActive && !canDelete) return null

  return (
    <div className='flex justify-end gap-1'>
      {canChangeRole && (
        <RowAction
          icon={ShieldCheck}
          label={t('users.changeRole')}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('role')
          }}
        />
      )}
      {canToggleActive && (
        <RowAction
          icon={isActive ? UserX : UserCheck}
          label={isActive ? tr('Deactivate') : tr('Activate')}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('status')
          }}
        />
      )}
      {canDelete && (
        <RowAction
          icon={Trash2}
          destructive
          label={tr('Delete')}
          onClick={() => {
            setCurrentRow(row.original)
            setOpen('delete')
          }}
        />
      )}
    </div>
  )
}
