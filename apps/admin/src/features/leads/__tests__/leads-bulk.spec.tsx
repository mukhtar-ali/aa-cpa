// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axe from 'axe-core'
import { DEFAULT_FOLLOW_UP_TEMPLATES, PermissionEnum as P, type LeadAdmin } from '@repo/shared'
import { bulkUpdateAdminLeads, getAdminLeads, logAdminLeadFollowUp } from '@/lib/leads-api'
import { useAuthStore } from '@/stores/auth-store'
import { Leads } from '..'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/leads-api', () => ({
  getAdminLeads: vi.fn(),
  getAdminLeadById: vi.fn(),
  getAdminLeadActivity: vi.fn(async () => []),
  bulkUpdateAdminLeads: vi.fn(),
  logAdminLeadFollowUp: vi.fn(async () => undefined),
  updateAdminLead: vi.fn(),
  addAdminLeadNote: vi.fn(),
  exportAdminLeadsCsv: vi.fn(),
}))
vi.mock('@/lib/services-api', () => ({ getAdminServices: vi.fn(async () => ({ items: [] })) }))
vi.mock('@/lib/system-api', () => ({ getFollowUpTemplates: vi.fn(async () => DEFAULT_FOLLOW_UP_TEMPLATES) }))
vi.mock('@/lib/staff-api', () => ({ getAssignableStaff: vi.fn(async () => []) }))
vi.mock('@/components/layout/page-shell', () => ({ PageShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }))
vi.mock('../components/privacy-card', () => ({ PrivacyCard: () => null }))

const lead = (id: string, fullName: string, mobile = '+966551234567') =>
  ({ id, fullName, mobile, email: `${id}@example.com`, source: 'contact', status: 'new', language: 'en', createdAt: '2026-12-01T00:00:00Z' }) as unknown as LeadAdmin

async function open(permissions: P[]) {
  vi.mocked(getAdminLeads).mockResolvedValue({ items: [lead('a', 'Amal'), lead('b', 'Badr', '0112223333')], total: 2, totalPages: 1 })
  useAuthStore.setState((state) => ({ auth: { ...state.auth, user: { permissions } as never } }))
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  await act(async () => {
    root.render(
      <QueryClientProvider client={new QueryClient()}>
        <Leads />
      </QueryClientProvider>
    )
  })
  await settle()
  await settle()
  return {
    container,
    click: async (element: Element) => {
      await act(async () => (element as HTMLElement).click())
      await settle()
    },
    // Radix selects open on pointer events jsdom lacks: the keyboard works.
    pick: async (label: string, option: string) => {
      const trigger = document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!
      await act(async () => {
        trigger.focus()
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      })
      await settle()
      const item = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent === option)!
      await act(async () => {
        item.focus()
        item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      })
      await settle()
    },
    close: () => act(() => root.unmount()),
  }
}

const byLabel = (label: string) => document.querySelector(`[aria-label="${label}"]`)
const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === text)!
const bar = () => document.querySelector('[data-testid="lead-bulk-bar"]')

describe('Inquiries: bulk changes and follow-up', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Element.prototype.scrollIntoView = () => {}
  })

  it('offers a viewer neither selection nor follow-up', async () => {
    const view = await open([P.AdminPortalLeadsView])
    expect(document.body.textContent).toContain('Amal')
    expect(byLabel('Select Amal')).toBeNull()
    expect(document.body.textContent).not.toContain('Select all on this page')
    expect(byLabel('WhatsApp Amal')).toBeNull()
    expect(byLabel('Email Amal')).toBeNull()
    await view.close()
  })

  it('offers WhatsApp only for a mobile, and records the follow-up', async () => {
    const view = await open([P.AdminPortalLeadsView, P.AdminPortalLeadsUpdate])
    const link = byLabel('WhatsApp Amal') as HTMLAnchorElement
    expect(link.href).toContain('https://wa.me/966551234567?text=Hello%20Amal')
    expect(byLabel('WhatsApp Badr')).toBeNull()
    expect((byLabel('Email Badr') as HTMLAnchorElement).href).toContain('mailto:b@example.com?subject=')
    link.addEventListener('click', (event) => event.preventDefault())
    await view.click(link)
    expect(logAdminLeadFollowUp).toHaveBeenCalledWith('a', 'whatsapp')
    await view.close()
  })

  it('changes the chosen leads after asking, and names the ones that failed', async () => {
    vi.mocked(bulkUpdateAdminLeads).mockResolvedValue({ results: [{ id: 'a', ok: true }, { id: 'b', ok: false, error: 'It no longer exists' }] })
    const view = await open([P.AdminPortalLeadsView, P.AdminPortalLeadsUpdate])
    expect(bar()).toBeNull()
    await view.click(byLabel('Select Amal')!)
    await view.click(byLabel('Select Badr')!)
    expect(bar()?.textContent).toContain('2 selected')
    expect(button('Apply').disabled).toBe(true)

    await view.pick('New status', 'contacted')
    await view.click(button('Apply'))
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('Change 2 inquiries?')
    expect(bulkUpdateAdminLeads).not.toHaveBeenCalled()
    await view.click(button('Change'))

    expect(vi.mocked(bulkUpdateAdminLeads).mock.calls[0][0]).toEqual({ ids: ['a', 'b'], status: 'contacted' })
    const result = document.querySelector('[data-testid="lead-bulk-result"]')?.textContent
    expect(result).toContain('1 changed, 1 failed')
    expect(result).toContain('Badr: It no longer exists')
    expect(bar()).toBeNull()
    await view.close()
  })

  it('has no serious accessibility violations with leads selected', async () => {
    const view = await open([P.AdminPortalLeadsView, P.AdminPortalLeadsUpdate])
    await view.click(byLabel('Select Amal')!)
    const { violations } = await axe.run(view.container, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
    await view.close()
  })
})
