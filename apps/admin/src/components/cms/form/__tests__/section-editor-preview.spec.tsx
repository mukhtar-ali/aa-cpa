// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PermissionEnum } from '@repo/shared'
import { createPreviewDraft } from '@/lib/preview-api'
import { useAuthStore } from '@/stores/auth-store'
import { SectionForm } from '../SectionEditor'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/preview-api', () => ({ createPreviewDraft: vi.fn() }))
vi.mock('@/hooks/use-unsaved-changes', () => ({ useUnsavedChanges: () => undefined, snapshot: (value: unknown) => JSON.stringify(value) }))

const pass = { safeParse: (data: unknown) => ({ success: true, data }) } as never

async function renderForm(type: string, permissions: PermissionEnum[] = [PermissionEnum.AdminPortalSiteContentUpdate]) {
  useAuthStore.getState().auth.setUser({ id: 'me', email: 'me@firm.sa', fullName: 'Me', permissions } as never)
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  await act(async () => {
    createRoot(container).render(
      <QueryClientProvider client={new QueryClient()}>
        <SectionForm type={type} fields={[]} schema={pass} data={{}} />
      </QueryClientProvider>
    )
  })
  const button = (lang: 'ar' | 'en') => document.querySelector<HTMLButtonElement>(`[data-testid="section-preview-${lang}"]`)
  return { act, button }
}

describe('SectionEditor preview', () => {
  beforeEach(() => {
    vi.mocked(createPreviewDraft).mockReset()
  })

  it.each(['page-home', 'page-about', 'page-contact', 'legal-privacy', 'site-chrome'])('offers Arabic and English previews for %s', async (type) => {
    const view = await renderForm(type)
    expect(view.button('ar')).not.toBeNull()
    expect(view.button('en')).not.toBeNull()
    expect(document.body.textContent).toContain('30 minutes')
  })

  it.each(['estimator-config', 'spam-settings', 'notification-settings'])('has no preview for %s', async (type) => {
    expect((await renderForm(type)).button('ar')).toBeNull()
  })

  it('has no preview and no Save without the permission to edit site content', async () => {
    expect((await renderForm('page-home', [PermissionEnum.AdminPortalSiteContentView])).button('ar')).toBeNull()
    expect(document.querySelector('[data-testid="section-save-page-home"]')).toBeNull()
  })

  it('offers Save and preview to a holder of the legacy Manage Content permission', async () => {
    expect((await renderForm('page-home', [PermissionEnum.AdminPortalManageContent])).button('ar')).not.toBeNull()
    expect(document.querySelector('[data-testid="section-save-page-home"]')).not.toBeNull()
  })

  it('posts the unsaved values in the chosen language and sends the new tab to the link', async () => {
    const tab = { location: { href: '' }, opener: {}, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as never)
    vi.mocked(createPreviewDraft).mockResolvedValue({ url: 'http://web.test/api/preview?token=t', expiresAt: '2026-12-12T10:00:00Z' })
    const view = await renderForm('page-about')
    await view.act(async () => view.button('en')!.click())
    expect(createPreviewDraft).toHaveBeenCalledWith({ sectionType: 'page-about', data: {}, lang: 'en' })
    expect(tab.location.href).toBe('http://web.test/api/preview?token=t')
    open.mockRestore()
  })

  it('closes the tab again when the preview is refused', async () => {
    const tab = { location: { href: '' }, opener: {}, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as never)
    vi.mocked(createPreviewDraft).mockRejectedValue({ response: { status: 422, data: { message: 'Validation failed' } } })
    const view = await renderForm('page-about')
    await view.act(async () => view.button('ar')!.click())
    expect(tab.close).toHaveBeenCalled()
    open.mockRestore()
  })
})
