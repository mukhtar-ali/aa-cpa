import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RoleFormSchema, type PermissionEnum, type RoleFormModel } from '@repo/shared'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/use-t'
import { apiErrorMessage } from '@/lib/api-error'
import { createRole, updateRole } from '@/lib/roles-api'
import { useAuthStore } from '@/stores/auth-store'
import { PermissionGrid } from './permission-grid'

export interface RoleDraft extends RoleFormModel {
  /** Absent for a new role. */
  id?: string
  version?: number
  readOnly?: boolean
  superAdmin?: boolean
}

export function RoleEditorDialog({ draft, onClose }: { draft: RoleDraft; onClose: () => void }) {
  const t = useT()
  const queryClient = useQueryClient()
  const held = useAuthStore((state) => state.auth.user?.permissions)
  const [nameAr, setNameAr] = useState(draft.nameAr)
  const [nameEn, setNameEn] = useState(draft.nameEn)
  const [description, setDescription] = useState(draft.description ?? '')
  const [permissions, setPermissions] = useState<PermissionEnum[]>(draft.permissions)
  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: (data: RoleFormModel) =>
      draft.id ? updateRole(draft.id, { ...data, version: draft.version ?? 1 }) : createRole(data),
    onSuccess: () => {
      toast.success(t('roles.saved'))
      onClose()
    },
    onError: (err) => setError(apiErrorMessage(err, t('roles.saveFailed'))),
    // Also after a refused save, so the list shows what is stored now.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['roles'] }),
  })

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const parsed = RoleFormSchema.safeParse({ nameAr, nameEn, description, permissions })
    if (!parsed.success) {
      setError(t('roles.namesRequired'))
      return
    }
    setError('')
    save.mutate(parsed.data)
  }

  const title = draft.readOnly ? t('roles.viewTitle') : draft.id ? t('roles.editTitle') : t('roles.createTitle')

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className='flex max-h-[90vh] flex-col sm:max-w-5xl'>
        <DialogHeader className='text-start'>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{draft.superAdmin ? t('roles.superAdminHint') : t('roles.hint')}</DialogDescription>
        </DialogHeader>
        <form id='role-form' onSubmit={submit} noValidate className='flex flex-col gap-4 overflow-y-auto px-0.5'>
          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='flex flex-col gap-2'>
              <Label htmlFor='role-name-ar'>{t('roles.nameAr')}</Label>
              <Input id='role-name-ar' dir='rtl' lang='ar' value={nameAr} onChange={(e) => setNameAr(e.target.value)} disabled={draft.readOnly} maxLength={80} />
            </div>
            <div className='flex flex-col gap-2'>
              <Label htmlFor='role-name-en'>{t('roles.nameEn')}</Label>
              <Input id='role-name-en' dir='ltr' lang='en' value={nameEn} onChange={(e) => setNameEn(e.target.value)} disabled={draft.readOnly} maxLength={80} />
            </div>
          </div>
          <div className='flex flex-col gap-2'>
            <Label htmlFor='role-description'>{t('roles.about')}</Label>
            <Input id='role-description' dir='auto' value={description} onChange={(e) => setDescription(e.target.value)} disabled={draft.readOnly} maxLength={300} />
          </div>
          <PermissionGrid value={permissions} onChange={setPermissions} held={held ?? []} readOnly={draft.readOnly} />
          {error && <p role='alert' className='text-sm text-destructive'>{error}</p>}
        </form>
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose} disabled={save.isPending}>
            {draft.readOnly ? t('common.close') : t('common.cancel')}
          </Button>
          {!draft.readOnly && (
            <Button type='submit' form='role-form' disabled={save.isPending}>
              {save.isPending && <Loader2 className='size-4 animate-spin' />}
              {save.isPending ? t('roles.saving') : t('roles.save')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
