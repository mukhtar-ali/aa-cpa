// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axe from 'axe-core'
import { PermissionEnum as P, type JobApplicationModel } from '@repo/shared'
import { bulkUpdateAdminApplications, getJobApplicationResumeLink } from '@/lib/careers-api'
import { useAuthStore } from '@/stores/auth-store'
import { ApplicationsList } from '../components/applications-list'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/careers-api', () => ({
  getJobApplicationResumeLink: vi.fn(async () => ({ url: 'https://api.test/cv', expiresAt: '2026-12-01T00:05:00Z', expiresIn: 300 })),
  bulkUpdateAdminApplications: vi.fn(),
  addAdminApplicationNote: vi.fn(),
  deleteJobApplication: vi.fn(),
  getAdminApplicationById: vi.fn(),
  getAdminApplications: vi.fn(),
  updateAdminApplication: vi.fn(),
}))
vi.mock('@/lib/staff-api', () => ({ getAssignableStaff: vi.fn(async () => []) }))

const application = (id: string, fullName: string, resumeName: string, status: string) =>
  ({ id, fullName, resumeName, resumeSize: 2048, status, email: `${id}@example.com`, mobile: '+966551234567', language: 'en', createdAt: '2026-12-01T00:00:00Z' }) as unknown as JobApplicationModel

const items = [application('a', 'Amal', 'amal.PDF', 'reviewed'), application('b', 'Badr', 'badr.docx', 'pending')]

async function open(permissions: P[]) {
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
        <ApplicationsList items={items} isLoading={false} />
      </QueryClientProvider>
    )
  })
  await settle()
  return {
    container,
    click: async (element: Element) => {
      await act(async () => (element as HTMLElement).click())
      await settle()
    },
    close: () => act(() => root.unmount()),
  }
}

const byLabel = (label: string) => document.querySelector(`[aria-label="${label}"]`)
const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!
const bar = () => document.querySelector('[data-testid="application-bulk-bar"]')
const confirmation = () => document.querySelector('[role="alertdialog"]')

describe('Applications: CV viewer and bulk status', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a PDF inside the admin, asking for an inline link only when opened', async () => {
    const view = await open([P.AdminPortalApplicationsView])
    expect(getJobApplicationResumeLink).not.toHaveBeenCalled()
    await view.click(byLabel('View CV of Amal')!)
    expect(getJobApplicationResumeLink).toHaveBeenCalledTimes(1)
    expect(getJobApplicationResumeLink).toHaveBeenCalledWith('a', 'inline')
    const frame = document.querySelector('iframe')!
    expect(frame.getAttribute('src')).toBe('https://api.test/cv')
    expect(frame.title).toBe('CV of Amal')
    await view.close()
  })

  it('takes the CV away when the link expires', async () => {
    vi.mocked(getJobApplicationResumeLink).mockResolvedValueOnce({ url: 'https://api.test/old', expiresAt: '', expiresIn: 0.05 })
    const view = await open([P.AdminPortalApplicationsView])
    await view.click(byLabel('View CV of Amal')!)
    const { act } = await import('react')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 120)))
    expect(document.querySelector('iframe')).toBeNull()
    expect(document.body.textContent).toContain('The link to this CV has expired.')
    await view.click(button('Open again'))
    expect(document.querySelector('iframe')?.getAttribute('src')).toBe('https://api.test/cv')
    await view.close()
  })

  it('offers only a download for a Word CV, and no selection to a viewer', async () => {
    const view = await open([P.AdminPortalApplicationsView])
    expect(byLabel('View CV of Badr')).toBeNull()
    expect(byLabel('Download CV of Badr')).not.toBeNull()
    expect(byLabel('Select Amal')).toBeNull()
    expect(document.body.textContent).not.toContain('Select all on this page')
    await view.close()
  })

  it('says what a bulk change will do, then names the ones that could not move', async () => {
    vi.mocked(bulkUpdateAdminApplications).mockResolvedValue({
      results: [{ id: 'a', ok: true }, { id: 'b', ok: false, error: 'It cannot move from Pending to Shortlisted' }],
    })
    const view = await open([P.AdminPortalApplicationsView, P.AdminPortalApplicationsUpdate])
    await view.click(byLabel('Select Amal')!)
    await view.click(byLabel('Select Badr')!)
    expect(bar()?.textContent).toContain('2 selected')

    await view.click(button('Shortlist'))
    expect(confirmation()?.textContent).toContain('Change 2 applications?')
    expect(confirmation()?.textContent).toContain('1 of them cannot move there')
    expect(bulkUpdateAdminApplications).not.toHaveBeenCalled()
    await view.click(button('Change'))

    expect(vi.mocked(bulkUpdateAdminApplications).mock.calls[0][0]).toEqual({ ids: ['a', 'b'], status: 'shortlisted' })
    const result = document.querySelector('[data-testid="application-bulk-result"]')?.textContent
    expect(result).toContain('1 changed, 1 failed')
    expect(result).toContain('Badr: It cannot move from Pending to Shortlisted')
    expect(bar()).toBeNull()
    await view.close()
  })

  it('warns that a rejection cannot be undone', async () => {
    const view = await open([P.AdminPortalApplicationsView, P.AdminPortalApplicationsUpdate])
    await view.click(byLabel('Select Amal')!)
    await view.click(button('Reject'))
    expect(confirmation()?.textContent).toContain('A rejected application cannot be moved again.')
    await view.close()
  })

  it('has no serious accessibility violations with applications selected', async () => {
    const view = await open([P.AdminPortalApplicationsView, P.AdminPortalApplicationsUpdate])
    await view.click(byLabel('Select Amal')!)
    const { violations } = await axe.run(view.container, { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
    await view.close()
  })
})
