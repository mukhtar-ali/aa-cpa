// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import axe from 'axe-core'
import { LanguageProvider } from '@/i18n/language-context'
import { diffVersions } from '@/lib/revision-diff'
import { getRevision, getRevisions, restoreRevision } from '@/lib/revisions-api'
import { RevisionHistory } from '../RevisionHistory'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/revisions-api', () => ({ getRevisions: vi.fn(), getRevision: vi.fn(), restoreRevision: vi.fn() }))

const version = (en: string, ar: string, spread: number) => ({
  hero: { title: { ar, en } },
  sections: [{ id: 'scope', body: { ar: 'نص', en: `<p>${en}</p>` } }],
  spreadPercent: spread,
})
const OLD = version('We keep your data safe', 'نحفظ بياناتك بأمان', 10)
const NEW = version('We keep your records safe', 'نحفظ سجلاتك بأمان', 15)

describe('what changed between two versions', () => {
  it('marks whole words in each language, and changed values', () => {
    const changes = diffVersions(OLD, NEW)
    const marked = (path: string, language?: string) =>
      changes
        .find((c) => c.path === path && c.language === language)!
        .parts.filter((p) => p.added || p.removed)
        .map((p) => `${p.added ? '+' : '-'}${p.value}`)

    expect(marked('hero.title', 'en')).toEqual(['-data', '+records'])
    // Arabic is compared word by word, not letter by letter.
    expect(marked('hero.title', 'ar')).toEqual(['-بياناتك', '+سجلاتك'])
    expect(marked('sections.scope.body', 'en')).toEqual(['-data', '+records'])
    expect(marked('spreadPercent')).toEqual(['-10', '+15'])
    expect(diffVersions(OLD, OLD)).toEqual([])
  })

  it('matches rows by id, so an inserted section does not rewrite the others', () => {
    const before = { sections: [{ id: 'a', title: 'A' }] }
    const after = { sections: [{ id: 'new', title: 'N' }, { id: 'a', title: 'A' }] }
    expect(diffVersions(before, after).map((c) => c.path)).toEqual(['sections.new.id', 'sections.new.title'])
  })
})

const rows = [
  { id: 'b', createdAt: '2026-12-10T10:00:00.000Z', actorName: 'Huda', restoredFromId: null },
  { id: 'a', createdAt: '2026-12-01T10:00:00.000Z', actorName: null, restoredFromId: null },
]

async function open(props: Partial<React.ComponentProps<typeof RevisionHistory>> = {}, language: 'ar' | 'en' = 'en') {
  vi.mocked(getRevisions).mockResolvedValue(rows)
  vi.mocked(getRevision).mockImplementation(async (_, id) => ({ ...rows.find((r) => r.id === id)!, data: id === 'a' ? OLD : NEW }))
  vi.mocked(restoreRevision).mockResolvedValue({ data: OLD })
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
  const onRestored = vi.fn()
  const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)))
  const click = async (element: Element) => {
    await act(async () => (element as HTMLElement).click())
    await settle()
  }
  await act(async () => {
    root.render(
      <LanguageProvider language={language}>
        <QueryClientProvider client={new QueryClient()}>
          <RevisionHistory type='legal-privacy' canRestore unsaved={false} onRestored={onRestored} {...props} />
        </QueryClientProvider>
      </LanguageProvider>
    )
  })
  await click(document.querySelector('[data-testid="history-legal-privacy"]')!)
  return { click, onRestored, close: () => act(() => root.unmount()) }
}

const dialog = () => document.querySelector('[role="dialog"]')!
const buttons = (text: string) => [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text)

describe('History dialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('lists who saved and marks the differences between two ticked versions', async () => {
    const view = await open()
    expect(dialog().textContent).toContain('Huda')
    expect(dialog().textContent).toContain('As it was before history started')
    for (const box of dialog().querySelectorAll('[role="checkbox"]')) await view.click(box)
    expect([...dialog().querySelectorAll('ins')].map((e) => e.textContent)).toContain('records')
    expect([...dialog().querySelectorAll('del')].map((e) => e.textContent)).toContain('data')
    await view.close()
  })

  it('restores an earlier version only after confirming', async () => {
    const view = await open({ unsaved: true })
    // Only the earlier one can be restored.
    expect(buttons('Restore')).toHaveLength(1)
    await view.click(buttons('Restore')[0])
    expect(restoreRevision).not.toHaveBeenCalled()
    const confirm = document.querySelector('[role="alertdialog"]')!
    expect(confirm.textContent).toContain('unsaved changes will be lost')
    await view.click([...confirm.querySelectorAll('button')].find((b) => b.textContent === 'Restore')!)
    expect(restoreRevision).toHaveBeenCalledWith('legal-privacy', 'a')
    expect(view.onRestored).toHaveBeenCalledWith(OLD)
    await view.close()
  })

  it('offers no restore to someone who may not save', async () => {
    const view = await open({ canRestore: false })
    expect(buttons('Restore')).toHaveLength(0)
    await view.close()
  })

  it.each(['en', 'ar'] as const)('has no serious accessibility violations in %s', async (language) => {
    const view = await open({}, language)
    for (const box of dialog().querySelectorAll('[role="checkbox"]')) await view.click(box)
    const { violations } = await axe.run(dialog(), { rules: { 'color-contrast': { enabled: false } } })
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
    await view.close()
  })
})
