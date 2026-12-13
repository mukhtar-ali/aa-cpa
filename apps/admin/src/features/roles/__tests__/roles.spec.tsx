// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PermissionEnum as P, type RoleViewModel } from '@repo/shared'
import { LanguageProvider, type AdminLanguage } from '@/i18n/language-context'
import { getRoles } from '@/lib/roles-api'
import { useAuthStore } from '@/stores/auth-store'
import { Roles } from '..'
import { PermissionGrid } from '../permission-grid'
import { togglePermission } from '../toggle'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/roles-api', () => ({ getRoles: vi.fn(), createRole: vi.fn(), updateRole: vi.fn(), deleteRole: vi.fn() }))
// The page frame brings the router and the sidebar with it; only the title, actions and body matter here.
vi.mock('@/components/layout/page-shell', () => ({
  PageShell: ({ actions, children }: { actions?: React.ReactNode; children: React.ReactNode }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
}))

async function render(node: React.ReactNode, language: AdminLanguage = 'en') {
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  await act(async () => {
    createRoot(container).render(
      <QueryClientProvider client={new QueryClient()}>
        <LanguageProvider language={language}>{node}</LanguageProvider>
      </QueryClientProvider>
    )
  })
  return { act }
}

const box = (permission: P) => document.querySelector<HTMLButtonElement>(`[data-permission="${permission}"]`)!
const ticked = (permission: P) => box(permission).getAttribute('aria-checked') === 'true'

function Harness({ held, start = [], readOnly }: { held: P[]; start?: P[]; readOnly?: boolean }) {
  const [value, setValue] = useState<P[]>(start)
  return <PermissionGrid value={value} onChange={setValue} held={held} readOnly={readOnly} />
}

describe('ticking permissions', () => {
  it('brings View with the first tick and takes the rest with View', () => {
    const added = togglePermission([], 'services', 'create', true)
    expect(added.sort()).toEqual([P.AdminPortalServicesCreate, P.AdminPortalServicesView].sort())
    expect(togglePermission(added, 'services', 'view', false)).toEqual([])
    expect(togglePermission(added, 'services', 'create', false)).toEqual([P.AdminPortalServicesView])
    // An area without View takes its one tick alone.
    expect(togglePermission([], 'system', 'control', true)).toEqual([P.AdminPortalSystemControl])
  })

  it('ticks View on screen with Add, and leaves other areas alone', async () => {
    const view = await render(<Harness held={Object.values(P)} />)
    await view.act(async () => box(P.AdminPortalServicesCreate).click())
    expect(ticked(P.AdminPortalServicesView)).toBe(true)
    expect(ticked(P.AdminPortalSectorsView)).toBe(false)
  })

  it('disables what the signed-in user does not hold, and everything when read-only', async () => {
    await render(<Harness held={[P.AdminPortalServicesView]} />)
    expect(box(P.AdminPortalServicesView).disabled).toBe(false)
    expect(box(P.AdminPortalLeadsErase).disabled).toBe(true)

    await render(<Harness held={Object.values(P)} readOnly />)
    expect([...document.querySelectorAll<HTMLButtonElement>('[data-permission]')].every((b) => b.disabled)).toBe(true)
  })

  it('names every box by its area and action, in both languages', async () => {
    await render(<Harness held={[]} />)
    expect(document.querySelectorAll('[data-permission]')).toHaveLength(Object.values(P).length)
    expect(box(P.AdminPortalLeadsErase).getAttribute('aria-label')).toBe('Enquiries: Erase')
    await render(<Harness held={[]} />, 'ar')
    expect(box(P.AdminPortalLeadsErase).getAttribute('aria-label')).toBe('الاستفسارات: محو')
  })
})

const role = (over: Partial<RoleViewModel>): RoleViewModel => ({
  id: 'editor', nameAr: 'محرر', nameEn: 'Editor', description: null, isSuperAdmin: false, permissions: [],
  version: 1, userCount: 2, assignable: true, editable: true, ...over,
})
const ROLES = [
  role({ id: 'root', nameAr: 'المدير العام', nameEn: 'Super Admin', isSuperAdmin: true, assignable: false, editable: false }),
  role({}),
]
const signIn = (permissions: P[]) => useAuthStore.getState().auth.setUser({ id: 'me', email: 'me@firm.sa', fullName: 'Me', permissions } as never)
const button = (label: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)

describe('Roles screen', () => {
  beforeEach(() => {
    vi.mocked(getRoles).mockResolvedValue(ROLES)
  })

  const open = async (language: AdminLanguage = 'en') => {
    const view = await render(<Roles />, language)
    await view.act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
    return view
  }

  it('offers only viewing of Super Admin, and edit, copy and delete of the others', async () => {
    signIn(Object.values(P))
    await open()
    expect(button('View: Super Admin')).not.toBeNull()
    expect(button('Delete: Super Admin')).toBeNull()
    for (const label of ['Edit: Editor', 'Copy: Editor', 'Delete: Editor']) expect(button(label)).not.toBeNull()
  })

  it('offers only viewing to someone who may only view roles', async () => {
    signIn([P.AdminPortalRolesView])
    await open()
    expect(button('View: Editor')).not.toBeNull()
    expect(button('Copy: Editor')).toBeNull()
    expect(button('Delete: Editor')).toBeNull()
    expect(document.body.textContent).not.toContain('New role')
  })

  it('shows Arabic names and words in Arabic', async () => {
    signIn(Object.values(P))
    await open('ar')
    expect(document.body.textContent).toContain('محرر')
    expect(document.body.textContent).toContain('دور جديد')
    expect(button('تعديل: محرر')).not.toBeNull()
  })
})
