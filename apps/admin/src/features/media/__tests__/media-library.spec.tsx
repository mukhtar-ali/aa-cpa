// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axe from 'axe-core'
import { PermissionEnum as P, type MediaAssetModel } from '@repo/shared'
import { ImageInput } from '@/components/cms/form/ImageInput'
import { LanguageProvider } from '@/i18n/language-context'
import { deleteMedia, getMedia, updateMediaAlt } from '@/lib/media-api'
import { useAuthStore } from '@/stores/auth-store'
import { MediaLibrary } from '..'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/media-api', () => ({ getMedia: vi.fn(), updateMediaAlt: vi.fn(async () => ({ updated: 2, keptOverride: 1 })), deleteMedia: vi.fn(async () => undefined) }))
vi.mock('@/components/layout/page-shell', () => ({
  PageShell: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}))

const asset = (id: string, fileName: string, usages: MediaAssetModel['usages'] = []): MediaAssetModel => ({
  id,
  url: `https://files.test/${fileName}`,
  fileName,
  mimeType: 'image/webp',
  width: 640,
  height: 480,
  sizeBytes: 4096,
  altAr: 'واجهة المكتب',
  altEn: 'Office front',
  uploadedByName: 'Huda',
  createdAt: '2026-12-01T10:00:00.000Z',
  usages,
})
const used = asset('a', 'office.webp', [{ entityType: 'office', entityId: 'o1', label: 'Riyadh', fieldPath: 'image', altOverridden: true }])
const free = asset('b', 'spare.webp')

async function open(node: React.ReactNode, permissions: P[], language: 'ar' | 'en' = 'en') {
  vi.mocked(getMedia).mockResolvedValue({ items: [used, free], nextCursor: null, total: 2 })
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
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.lang = language
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  await act(async () => {
    root.render(
      <LanguageProvider language={language}>
        <QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>
      </LanguageProvider>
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

const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)
const button = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)
const dialog = () => document.querySelector('[role="dialog"]')
const everything = [P.AdminPortalMediaView, P.AdminPortalMediaUpdate, P.AdminPortalMediaDelete]

async function seriousViolations(element: Element) {
  const { violations } = await axe.run(element, { rules: { 'color-contrast': { enabled: false } } })
  return violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)
}

describe('Media library', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows where an image is used and offers no deletion while it is', async () => {
    const view = await open(<MediaLibrary />, everything)
    expect(document.body.textContent).toContain('Used in 1 place')
    await view.click(byLabel('Details of office.webp')!)
    expect(dialog()?.textContent).toContain('Office: Riyadh')
    expect(dialog()?.textContent).toContain('own description')
    expect(button('Delete image')).toBeUndefined()
    await view.close()
  })

  it('saves both descriptions and deletes an unused image after asking', async () => {
    const view = await open(<MediaLibrary />, everything)
    await view.click(byLabel('Details of spare.webp')!)
    await view.click(button('Save description')!)
    expect(updateMediaAlt).toHaveBeenCalledWith('b', { altAr: 'واجهة المكتب', altEn: 'Office front' })

    await view.click(button('Delete image')!)
    expect(deleteMedia).not.toHaveBeenCalled()
    const confirm = document.querySelector('[role="alertdialog"]')!
    await view.click([...confirm.querySelectorAll('button')].find((b) => b.textContent === 'Delete image')!)
    expect(deleteMedia).toHaveBeenCalledWith('b')
    await view.close()
  })

  it('lets a viewer read only', async () => {
    const view = await open(<MediaLibrary />, [P.AdminPortalMediaView])
    await view.click(byLabel('Details of spare.webp')!)
    expect(button('Save description')).toBeUndefined()
    expect(button('Delete image')).toBeUndefined()
    expect(document.querySelector<HTMLInputElement>('#media-alt-en')!.readOnly).toBe(true)
    await view.close()
  })

  it.each(['en', 'ar'] as const)('has no serious accessibility violations in %s', async (language) => {
    const view = await open(<MediaLibrary />, everything, language)
    expect(await seriousViolations(view.container)).toEqual([])
    await view.click(document.querySelector('[data-testid="media-a"]')!)
    expect(await seriousViolations(dialog()!)).toEqual([])
    await view.close()
  })

  it('fills an image field with the chosen picture, its size and both descriptions', async () => {
    const onChange = vi.fn()
    const view = await open(<ImageInput label='Photo' name='photo' value={null} onChange={onChange} />, [P.AdminPortalPagesUpdate])
    expect(getMedia).not.toHaveBeenCalled()
    await view.click(button('Choose from library')!)
    await view.click(byLabel('Choose spare.webp')!)
    expect(onChange).toHaveBeenCalledWith({ url: 'https://files.test/spare.webp', width: 640, height: 480, alt: { ar: 'واجهة المكتب', en: 'Office front' } })
    expect(dialog()).toBeNull()
    await view.close()
  })
})
