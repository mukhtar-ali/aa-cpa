import { PERMISSION_ACTIONS, PERMISSION_AREAS, type PermissionEnum } from '@repo/shared'
import { Checkbox } from '@/components/ui/checkbox'
import { useT } from '@/i18n/use-t'
import { togglePermission } from './toggle'

interface Props {
  value: PermissionEnum[]
  onChange: (value: PermissionEnum[]) => void
  /** What the signed-in user holds: nothing else can be ticked (FR-005). */
  held: PermissionEnum[]
  readOnly?: boolean
}

/** One row per area, one column per action; each box is announced by its area and action. */
export function PermissionGrid({ value, onChange, held, readOnly }: Props) {
  const t = useT()
  return (
    <div className='overflow-x-auto rounded-md border'>
      <table className='w-full text-sm'>
        <caption className='sr-only'>{t('roles.permissions')}</caption>
        <thead>
          <tr className='border-b'>
            <th scope='col' className='p-2 text-start font-medium'>{t('roles.area')}</th>
            {PERMISSION_ACTIONS.map((action) => (
              <th key={action} scope='col' className='p-2 text-center font-medium whitespace-nowrap'>
                {t(`roles.actions.${action}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSION_AREAS.map((area) => {
            const areaName = t(`roles.areas.${area.key}`)
            const actions: Partial<Record<(typeof PERMISSION_ACTIONS)[number], PermissionEnum>> = area.actions
            return (
              <tr key={area.key} className='border-b last:border-0'>
                <th scope='row' className='p-2 text-start font-normal'>{areaName}</th>
                {PERMISSION_ACTIONS.map((action) => {
                  const permission = actions[action]
                  if (!permission) return <td key={action} />
                  const checked = value.includes(permission)
                  return (
                    <td key={action} className='p-2 text-center'>
                      <Checkbox
                        checked={checked}
                        disabled={readOnly || (!checked && !held.includes(permission))}
                        onCheckedChange={(next) => onChange(togglePermission(value, area.key, action, next === true))}
                        aria-label={`${areaName}: ${t(`roles.actions.${action}`)}`}
                        data-permission={permission}
                      />
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
