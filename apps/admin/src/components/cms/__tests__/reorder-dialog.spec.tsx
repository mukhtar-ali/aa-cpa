// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LanguageProvider, type AdminLanguage } from '@/i18n/language-context'
import { ReorderDialog, type ReorderDialogProps } from '../ReorderDialog'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

type Row = { id: string; name: string; isPublished?: boolean; page?: string }

const rows: Row[] = [
  { id: 'a', name: 'Riyadh', isPublished: true, page: 'global' },
  { id: 'b', name: 'Jeddah', isPublished: false, page: 'global' },
  { id: 'c', name: 'Dammam', isPublished: true, page: 'contact' },
]

/** A real client render; the dialog portals into document.body. */
async function renderDialog(props: Partial<ReorderDialogProps<Row>>, language: AdminLanguage = 'en') {
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onOpenChange = vi.fn()
  const save = props.save ?? vi.fn().mockResolvedValue({ success: true })
  await act(async () => {
    createRoot(container).render(
      <QueryClientProvider client={client}>
        <LanguageProvider language={language}>
          <ReorderDialog<Row>
            open
            onOpenChange={onOpenChange}
            title='Reorder offices'
            queryKey={['test-rows']}
            load={props.load ?? (async () => rows.slice(0, 2))}
            save={save}
            renderLabel={(row) => row.name}
            {...props}
          />
        </LanguageProvider>
      </QueryClientProvider>
    )
  })
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  const click = async (testId: string) =>
    act(async () => {
      ;(document.querySelector(`[data-testid="${testId}"]`) as HTMLElement).click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  const clickText = async (text: string) =>
    act(async () => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)
      if (!button) throw new Error(`No button "${text}"`)
      button.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  const names = () => [...document.querySelectorAll('[data-testid^="sortable-item-"]')].map((el) => el.textContent)
  return { save, onOpenChange, click, clickText, names, act }
}

describe('ReorderDialog', () => {
  it('lists unpublished items with a Draft badge, and saves the new order with the order as loaded', async () => {
    const view = await renderDialog({})
    expect(view.names()).toEqual(['Riyadh', 'JeddahDraft'])
    expect(document.body.textContent).toContain('Draft')

    await view.click('move-down-a')
    expect(view.names()).toEqual(['JeddahDraft', 'Riyadh'])
    await view.clickText('Save order')
    expect(view.save).toHaveBeenCalledWith([{ id: 'b', order: 0 }, { id: 'a', order: 1 }], ['a', 'b'])
    expect(view.onOpenChange).toHaveBeenCalledWith(false)
  })

  it('keeps Save disabled until something moved, and Cancel saves nothing', async () => {
    const view = await renderDialog({})
    const saveButton = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Save order')
    expect(saveButton?.hasAttribute('disabled')).toBe(true)
    await view.click('move-up-b')
    await view.clickText('Cancel')
    expect(view.save).not.toHaveBeenCalled()
    expect(view.onOpenChange).toHaveBeenCalledWith(false)
  })

  it('on a conflicting change (409) shows the message and reloads the current order', async () => {
    let call = 0
    const load = vi.fn(async () => (call++ === 0 ? rows.slice(0, 2) : [rows[1], rows[0]]))
    const save = vi.fn().mockRejectedValue({ response: { status: 409, data: { currentIds: ['b', 'a'] } } })
    const view = await renderDialog({ load, save })
    await view.click('move-down-a')
    await view.clickText('Save order')
    await view.act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('The order changed while you were editing')
    expect(load).toHaveBeenCalledTimes(2)
    expect(view.names()).toEqual(['JeddahDraft', 'Riyadh'])
    expect(view.onOpenChange).not.toHaveBeenCalledWith(false)
  })

  it('orders one page at a time for scoped lists', async () => {
    const view = await renderDialog({ load: async () => rows, scopeOf: (row) => row.page ?? '', scopeLabel: (page) => `Page ${page}` })
    expect(view.names()).toEqual(['Riyadh', 'JeddahDraft'])
    expect(document.body.textContent).toContain('Page global')
    await view.click('move-down-a')
    await view.clickText('Save order')
    expect(view.save).toHaveBeenCalledWith([{ id: 'b', order: 0 }, { id: 'a', order: 1 }], ['a', 'b'])
  })

  it('speaks Arabic in Arabic', async () => {
    await renderDialog({}, 'ar')
    expect(document.body.textContent).toContain('حفظ الترتيب')
    expect(document.body.textContent).toContain('مسودة')
    expect(document.querySelector('[data-testid="move-up-a"]')?.getAttribute('aria-label')).toBe('نقل العنصر ١ إلى الأعلى')
  })
})
