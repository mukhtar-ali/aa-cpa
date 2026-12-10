// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PermissionEnum, type AuditEvent } from '@repo/shared'
import { LanguageProvider, type AdminLanguage } from '@/i18n/language-context'
import { auditParams } from '@/lib/audit-api'
import { useAuthStore } from '@/stores/auth-store'
import { AuditDetailSheet } from '../components/audit-detail-sheet'
import { ANY, buildAuditFilters } from '../filters'
import { AuditLog } from '../index'

vi.mock('@/lib/audit-api', async (original) => ({
  ...(await original<typeof import('@/lib/audit-api')>()),
  listAuditEvents: vi.fn(),
  exportAuditCsv: vi.fn(),
}))
vi.mock('@/components/layout/header', () => ({ Header: ({ children }: { children?: React.ReactNode }) => <header>{children}</header> }))
vi.mock('@/components/layout/main', () => ({ Main: ({ children }: { children?: React.ReactNode }) => <main>{children}</main> }))
vi.mock('@/components/search', () => ({ Search: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))
vi.mock('@/components/config-drawer', () => ({ ConfigDrawer: () => null }))
vi.mock('@/components/profile-dropdown', () => ({ ProfileDropdown: () => null }))

const event: AuditEvent = {
  id: 'e1',
  at: '2026-12-10T09:30:00Z',
  actorId: 'u1',
  actorName: 'Partner A',
  actorKind: 'user',
  action: 'estimator.update',
  targetType: 'estimator',
  targetId: 'estimator-config',
  targetLabel: 'estimator-config',
  changes: { baseFee: { from: 1000, to: 1200 }, tiers: { from: [1], to: [1, 2] } },
  meta: null,
  ipAddress: '10.0.0.1',
}

function signIn(permissions: PermissionEnum[]) {
  useAuthStore.getState().auth.setUser({ id: 'me', email: 'me@firm.sa', fullName: 'Me', permissions } as never)
}

/** A real client render (zustand serves its initial state to server rendering, so permissions would not apply). */
async function renderLog(language: AdminLanguage) {
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  const filters = buildAuditFilters({ actorId: ANY, action: ANY, targetType: ANY, q: '', fromDate: '', toDate: '' })
  client.setQueryData(['audit', filters], { pages: [{ items: [event], nextCursor: 'next' }], pageParams: [undefined] })
  await act(async () => {
    createRoot(container).render(
      <QueryClientProvider client={client}>
        <LanguageProvider language={language}>
          <AuditLog />
        </LanguageProvider>
      </QueryClientProvider>,
    )
  })
  return container.innerHTML
}

describe('Audit Log filters', () => {
  it('builds the API query from the filter bar, leaving out empty filters', () => {
    const filters = buildAuditFilters({ actorId: 'u1', action: 'privacy.erase', targetType: ANY, q: 'sara', fromDate: '2026-12-01', toDate: '2026-12-10' })
    expect(filters).toMatchObject({ actorId: 'u1', action: 'privacy.erase', targetType: undefined, q: 'sara' })
    expect(new Date(filters.from!).getTime()).toBe(new Date('2026-12-01T00:00:00').getTime())
    expect(new Date(filters.to!).getTime()).toBe(new Date('2026-12-10T23:59:59.999').getTime())
    expect(auditParams(filters, 'c1')).toEqual({ actorId: 'u1', action: 'privacy.erase', q: 'sara', from: filters.from, to: filters.to, cursor: 'c1', limit: 50 })
    expect(auditParams(buildAuditFilters({ actorId: ANY, action: ANY, targetType: ANY, q: '', fromDate: '', toDate: '' }))).toEqual({ limit: 50 })
  })
})

describe('Audit Log screen', () => {
  beforeEach(() => signIn([PermissionEnum.AdminPortalAuditView]))

  it('lists events with the actor, a translated action and a summary, in English', async () => {
    const html = await renderLog('en')
    expect(html).toContain('Audit log')
    expect(html).toContain('Partner A')
    expect(html).toContain('Estimator pricing changed')
    expect(html).toContain('2 fields changed')
    expect(html).toContain('Load more')
  })

  it('renders in Arabic', async () => {
    const html = await renderLog('ar')
    expect(html).toContain('سجل التدقيق')
    expect(html).toContain('تغيير أسعار حاسبة الأتعاب')
    expect(html).toContain('تغيّر حقلان')
    expect(html).not.toContain('Load more')
  })

  it('hides Export CSV without the export permission and shows it with it', async () => {
    expect(await renderLog('en')).not.toContain('Export CSV')
    signIn([PermissionEnum.AdminPortalAuditView, PermissionEnum.AdminPortalAuditExport])
    expect(await renderLog('en')).toContain('Export CSV')
  })

  it('gives every filter control an accessible name', async () => {
    await renderLog('en')
    for (const el of document.querySelectorAll('input, button[role="combobox"]')) {
      const named = el.getAttribute('aria-label') || el.closest('label')?.textContent?.trim()
      expect(named, el.outerHTML).toBeTruthy()
    }
  })
})

describe('Audit event detail', () => {
  it('shows each changed field with its from and to values', async () => {
    const { createRoot } = await import('react-dom/client')
    const { act } = await import('react')
    const container = document.createElement('div')
    document.body.appendChild(container)
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    await act(async () => {
      createRoot(container).render(
        <LanguageProvider language='en'>
          <AuditDetailSheet event={event} onOpenChange={() => undefined} />
        </LanguageProvider>,
      )
    })
    const text = document.body.textContent ?? ''
    expect(text).toContain('Event details')
    expect(text).toContain('baseFee')
    expect(text).toContain('1000')
    expect(text).toContain('1200')
    expect(text).toContain('[1,2]')
    expect(text).toContain('10.0.0.1')
  })
})
