import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PermissionEnum, type RoleViewModel } from '@repo/shared'
import { Copy, Eye, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ListEmpty } from '@/components/list-empty'
import { ListToolbar } from '@/components/list-toolbar'
import { PageShell } from '@/components/layout/page-shell'
import { LoadError } from '@/components/load-error'
import { RowAction } from '@/components/row-action'
import { SearchInput } from '@/components/search-input'
import { TableSkeleton } from '@/components/table-skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useT } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { useRoleName } from '@/lib/role-name'
import { deleteRole, getRoles } from '@/lib/roles-api'
import { copyOf } from './copy-of'
import { RoleEditorDialog, type RoleDraft } from './role-editor-dialog'

const BLANK: RoleDraft = { nameAr: '', nameEn: '', description: '', permissions: [] }

export function Roles() {
  const t = useT()
  const roleName = useRoleName()
  const queryClient = useQueryClient()
  const canCreate = useHasPermission(PermissionEnum.AdminPortalRolesCreate)
  const canUpdate = useHasPermission(PermissionEnum.AdminPortalRolesUpdate)
  const canDelete = useHasPermission(PermissionEnum.AdminPortalRolesDelete)
  const [draft, setDraft] = useState<RoleDraft | null>(null)
  const [deleting, setDeleting] = useState<RoleViewModel | null>(null)
  const [search, setSearch] = useState('')
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['roles'], queryFn: getRoles })

  const remove = useMutation({
    mutationFn: (id: string) => deleteRole(id),
    onSuccess: () => toast.success(t('roles.deleted')),
    onError: (err) => toast.error(apiErrorMessage(err, t('roles.deleteFailed'))),
    onSettled: () => {
      setDeleting(null)
      return queryClient.invalidateQueries({ queryKey: ['roles'] })
    },
  })

  const open = (role: RoleViewModel) =>
    setDraft({
      id: role.id,
      version: role.version,
      nameAr: role.nameAr,
      nameEn: role.nameEn,
      description: role.description ?? '',
      permissions: role.permissions,
      readOnly: !(role.editable && canUpdate),
      superAdmin: role.isSuperAdmin,
    })

  const term = search.trim().toLocaleLowerCase()
  const matches = (data ?? []).filter((role) => !term || `${roleName(role)} ${role.description ?? ''}`.toLocaleLowerCase().includes(term))

  return (
    <PageShell
      title={t('roles.title')}
      description={t('roles.description')}
      actions={
        canCreate && (
          <Button onClick={() => setDraft(BLANK)}>
            <Plus className='size-4' />
            {t('roles.new')}
          </Button>
        )
      }
    >
      {isLoading ? (
        <TableSkeleton columnCount={3} />
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <div className='flex flex-col gap-4'>
          <ListToolbar>
            <SearchInput placeholder={t('roles.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </ListToolbar>
          {!matches.length ? (
            <ListEmpty
              filtered={Boolean(data?.length)}
              icon={ShieldCheck}
              title={t('roles.title')}
              action={
                canCreate && (
                  <Button size='sm' onClick={() => setDraft(BLANK)}>
                    <Plus className='size-4' />
                    {t('roles.new')}
                  </Button>
                )
              }
            />
          ) : (
          <div className='overflow-x-auto rounded-md border'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('roles.name')}</TableHead>
                <TableHead>{t('roles.users')}</TableHead>
                <TableHead className='text-end'>{t('roles.actionsColumn')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {matches.map((role) => {
                const name = roleName(role)
                const editable = role.editable && canUpdate
                return (
                  <TableRow key={role.id} data-testid={`role-row-${role.id}`}>
                    <TableCell>
                      <span className='font-medium'>{name}</span>
                      {role.isSuperAdmin && (
                        <Badge variant='secondary' className='ms-2'>
                          {t('roles.builtIn')}
                        </Badge>
                      )}
                      {role.description && (
                        <p className='text-sm text-muted-foreground' dir='auto'>
                          {role.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{role.userCount}</TableCell>
                    <TableCell className='text-end whitespace-nowrap'>
                      <RowAction icon={editable ? Pencil : Eye} label={`${editable ? t('roles.edit') : t('roles.view')}: ${name}`} onClick={() => open(role)} />
                      {canCreate && role.assignable && (
                        <RowAction icon={Copy} label={`${t('roles.copy')}: ${name}`} onClick={() => setDraft(copyOf(role))} />
                      )}
                      {canDelete && role.editable && (
                        <RowAction icon={Trash2} destructive label={`${t('roles.delete')}: ${name}`} onClick={() => setDeleting(role)} />
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
          </div>
          )}
        </div>
      )}

      {draft && <RoleEditorDialog draft={draft} onClose={() => setDraft(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(isOpen) => !isOpen && !remove.isPending && setDeleting(null)}
          title={t('roles.deleteTitle')}
          desc={t('roles.deleteBody', { name: roleName(deleting) })}
          cancelBtnText={t('common.cancel')}
          confirmText={t('roles.delete')}
          destructive
          isLoading={remove.isPending}
          handleConfirm={() => remove.mutate(deleting.id)}
        />
      )}
    </PageShell>
  )
}
