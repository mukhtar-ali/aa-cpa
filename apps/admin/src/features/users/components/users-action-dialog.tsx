import { tr } from '@/i18n/tr'
import { useForm } from 'react-hook-form'
import { formResolver } from '@/lib/form-resolver'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { AddUserToAdminPortalSchema, PermissionEnum, type AddUserToAdminPortalModel } from '@repo/shared'
import { Input } from '@/components/ui/input'
import { useCreateUser, useRoles } from '../hooks/use-users'
import { useHasPermission } from '@/hooks/use-has-permission'
import { useT } from '@/i18n/use-t'
import { RoleSelect } from './role-select'
import { useSingleFlight } from '@/hooks/use-single-flight'

type UserActionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UsersActionDialog({ open, onOpenChange }: UserActionDialogProps) {
  const createUser = useCreateUser()
  const t = useT()
  const { data: roles, isError } = useRoles(open)
  // Without the right to edit users, only a role that grants nothing can be given.
  const canGrant = useHasPermission(PermissionEnum.AdminPortalUsersUpdate)
  const choices = (roles ?? []).filter((role) => role.assignable && (canGrant || role.permissions.length === 0))

  const form = useForm<AddUserToAdminPortalModel>({
    resolver: formResolver(AddUserToAdminPortalSchema),
    defaultValues: { fullName: '', email: '', roleId: '' },
  })

  const onSubmit = useSingleFlight(async (values: AddUserToAdminPortalModel) => {
    try {
      await createUser.mutateAsync(values)
      form.reset()
      onOpenChange(false)
    } catch {
      // Error handled by mutation hook
    }
  })

  const isLoading = createUser.isPending

  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        if (!isLoading) {
          form.reset()
          onOpenChange(state)
        }
      }}
    >
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{tr('Add new user')}</DialogTitle>
          <DialogDescription>
            {tr('Add a new user to the admin portal. Click save when you\'re done.')}
          </DialogDescription>
        </DialogHeader>
        <div className='max-h-[60vh] overflow-y-auto py-1 px-0.5'>
          <Form {...form}>
            <form
              id='user-form'
              onSubmit={form.handleSubmit(onSubmit)}
              className='flex flex-col gap-4'
            >
              <FormField
                control={form.control}
                name='fullName'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr('Full name')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={tr('John Doe')}
                        autoComplete='name'
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {tr('The user\'s display name.')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name='email'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tr('Email')}</FormLabel>
                    <FormControl>
                      <Input
                        type='email'
                        placeholder={tr('john.doe@example.com')}
                        autoComplete='email'
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {tr('The user\'s email address (used for login).')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='roleId'
                render={({ field }) => (
                  <FormItem>
                    <RoleSelect id='new-user-role' roles={choices} value={field.value} onChange={field.onChange} />
                    <FormDescription>{t('users.roleHelp')}</FormDescription>
                    {isError && <p role='alert' className='text-sm text-destructive'>{t('users.rolesLoadFailed')}</p>}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </div>
        <DialogFooter>
          <Button type='submit' form='user-form' disabled={isLoading}>
            {isLoading && <Loader2 className='size-4 animate-spin' />}
            {isLoading ? tr('Saving...') : tr('Save changes')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
