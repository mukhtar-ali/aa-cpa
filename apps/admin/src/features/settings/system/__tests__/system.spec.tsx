// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PermissionEnum as P, type SystemSettingsViewModel } from '@repo/shared'
import { toast } from 'sonner'
import { LanguageProvider, type AdminLanguage } from '@/i18n/language-context'
import { SETTINGS_PAGES, SETTINGS_PERMISSIONS } from '@/lib/page-permissions'
import { getSystemSettings, refreshSite, saveMaintenance } from '@/lib/system-api'
import { SystemSettingsFeature } from '..'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/system-api', () => ({ getSystemSettings: vi.fn(), saveMaintenance: vi.fn(), refreshSite: vi.fn() }))

const settings = (over: Partial<SystemSettingsViewModel['maintenance']> = {}): SystemSettingsViewModel => ({
  maintenance: { enabled: false, messageAr: '', messageEn: '', endsAt: null, ended: false, changedAt: null, ...over },
})

async function open(data = settings(), language: AdminLanguage = 'en') {
  vi.mocked(getSystemSettings).mockResolvedValue(data)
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
        <LanguageProvider language={language}>
          <SystemSettingsFeature />
        </LanguageProvider>
      </QueryClientProvider>
    )
  })
  await settle()
  return {
    click: async (element: HTMLElement) => {
      await act(async () => element.click())
      await settle()
    },
    close: () => act(() => root.unmount()),
  }
}

const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === text)!
const toggle = () => document.querySelector<HTMLButtonElement>('#maintenance-enabled')!

describe('System screen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(saveMaintenance).mockResolvedValue({})
  })

  it('is opened by the system control permission only', () => {
    expect(SETTINGS_PAGES['/settings/system']).toBe(P.AdminPortalSystemControl)
    expect(SETTINGS_PERMISSIONS).toContain(P.AdminPortalSystemControl)
  })

  it('asks before closing the website, and saves only when confirmed', async () => {
    const view = await open()
    await view.click(toggle())
    await view.click(button('Save'))
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('Close the website?')
    expect(saveMaintenance).not.toHaveBeenCalled()

    await view.click(button('Switch maintenance on'))
    expect(vi.mocked(saveMaintenance).mock.calls[0][0]).toEqual({ enabled: true, messageAr: '', messageEn: '', endsAt: null })
    await view.close()
  })

  it('opens the website without asking', async () => {
    const view = await open(settings({ enabled: true, messageEn: 'Back soon', changedAt: '2026-12-01T00:00:00Z' }))
    await view.click(toggle())
    await view.click(button('Save'))
    expect(document.querySelector('[role="alertdialog"]')).toBeNull()
    expect(vi.mocked(saveMaintenance).mock.calls[0][0]).toMatchObject({ enabled: false, endsAt: null })
    await view.close()
  })

  it('shows an ended window as off, with when it ended, and clears the time on save', async () => {
    const view = await open(settings({ ended: true, endsAt: '2026-01-02T10:00:00Z' }))
    expect(toggle().getAttribute('aria-checked')).toBe('false')
    expect(document.body.textContent).toContain('Ended at 2 Jan 2026')
    expect(document.querySelector<HTMLInputElement>('#maintenance-ends')!.value).toBe('')
    await view.click(button('Save'))
    expect(vi.mocked(saveMaintenance).mock.calls[0][0]).toMatchObject({ enabled: false, endsAt: null })
    await view.close()
  })

  it('says whether the website was refreshed, and why not', async () => {
    vi.mocked(refreshSite).mockResolvedValue({ ok: false, error: 'connect ECONNREFUSED' })
    const view = await open()
    await view.click(button('Refresh public site'))
    expect(toast.error).toHaveBeenCalledWith('Could not refresh the website', { description: 'connect ECONNREFUSED' })

    vi.mocked(refreshSite).mockResolvedValue({ ok: true, deliveredAt: '2026-12-01T00:00:00Z' })
    await view.click(button('Refresh public site'))
    expect(toast.success).toHaveBeenCalledWith('The website has been refreshed')
    await view.close()
  })

  it('speaks Arabic', async () => {
    const view = await open(settings(), 'ar')
    expect(document.body.textContent).toContain('وضع الصيانة')
    expect(document.body.textContent).toContain('تحديث الموقع العام')
    await view.close()
  })
})
