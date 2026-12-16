import { tr } from '@/i18n/tr'
import { DotsHorizontalIcon } from '@radix-ui/react-icons'
import { type Row } from '@tanstack/react-table'
import { ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu'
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

  // Nothing to offer (your own row, or no permission): no menu at all rather than an empty or misleading one (ADM-40).
  if (!canChangeRole && !canToggleActive && !canDelete) return null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          className='flex size-8 p-0 data-[state=open]:bg-muted'
          aria-label={tr('Open user actions menu')}
        >
          <DotsHorizontalIcon className='size-4' />
          <span className='sr-only'>{tr('Open menu')}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-[200px]'>
        <DropdownMenuGroup>
          {canChangeRole && (
            <DropdownMenuItem
              onClick={() => {
                setCurrentRow(row.original)
                setOpen('role')
              }}
            >
              {t('users.changeRole')}
              <DropdownMenuShortcut>
                <ShieldCheck size={16} />
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          {canToggleActive && (
            <DropdownMenuItem
              onClick={() => {
                setCurrentRow(row.original)
                setOpen('status')
              }}
            >
              {isActive ? tr('Deactivate') : tr('Activate')}
              <DropdownMenuShortcut>
                {isActive ? <UserX size={16} /> : <UserCheck size={16} />}
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          {canDelete && (
            <DropdownMenuItem
              onClick={() => {
                setCurrentRow(row.original)
                setOpen('delete')
              }}
              className='text-destructive!'
            >
              {tr('Delete')}
              <DropdownMenuShortcut>
                <Trash2 size={16} />
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
