// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PermissionEnum as P } from '@repo/shared'
import { useAuthStore } from '@/stores/auth-store'
import { ResourceManager } from '../ResourceManager'
import type { FieldDef } from '../model'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/components/upload/upload-tracker', () => ({ useUploading: () => false }))
vi.mock('@/hooks/use-unsaved-changes', () => ({ useUnsavedChanges: () => undefined, snapshot: (value: unknown) => JSON.stringify(value) }))

// Radix measures the switch and checkboxes; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Dialogs are portals: the last tree is unmounted before the page is cleared.
let unmount: (() => void) | null = null

type Item = { id: string; name: string; isPublished?: boolean }
const ITEMS: Item[] = [
  { id: 'live', name: 'Live office', isPublished: true },
  { id: 'draft', name: 'Draft office', isPublished: false },
]
const fields: FieldDef[] = [
  { kind: 'text', name: 'name', label: 'Name' },
  { kind: 'switch', name: 'isPublished', label: 'Published', initial: true },
] as FieldDef[]

async function render(permissions: P[], list: Item[] = ITEMS, listFields: FieldDef[] = fields) {
  useAuthStore.getState().auth.setUser({ id: 'me', email: 'me@firm.sa', fullName: 'Me', permissions } as never)
  const { createRoot } = await import('react-dom/client')
  const { act } = await import('react')
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  if (unmount) await act(async () => unmount!())
  document.body.innerHTML = ''
  const container = document.createElement('div')
  document.body.appendChild(container)
  const create = vi.fn(async () => undefined)
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
  client.setQueryData(['admin-offices'], list)
  const root = createRoot(container)
  unmount = () => root.unmount()
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ResourceManager
          noun='office'
          area='site_content'
          queryKey='admin-offices'
          fields={listFields}
          list={async () => list}
          create={create}
          update={vi.fn()}
          remove={vi.fn()}
          itemTitle={(item) => item.name}
          reorder={{ title: 'Order', save: vi.fn() }}
        />
      </QueryClientProvider>
    )
  })
  return { act, create }
}

const button = (label: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const VIEW = P.AdminPortalSiteContentView
const EDITOR = [VIEW, P.AdminPortalSiteContentCreate, P.AdminPortalSiteContentUpdate, P.AdminPortalSiteContentDelete]
const PUBLISHER = [...EDITOR, P.AdminPortalSiteContentPublish]

describe('ResourceManager shows only what the role allows', () => {
  it('offers no change control to someone who may only view', async () => {
    await render([VIEW])
    expect(document.body.textContent).toContain('Live office')
    expect(byTestId('add-admin-offices')).toBeNull()
    expect(byTestId('reorder-admin-offices')).toBeNull()
    for (const label of ['Edit Live office', 'Delete Live office', 'Edit Draft office', 'Delete Draft office']) expect(button(label)).toBeNull()
  })

  it('without Publish, deletes and saves drafts only, and says why', async () => {
    const view = await render(EDITOR)
    expect(button('Delete Draft office')).not.toBeNull()
    expect(button('Delete Live office')).toBeNull()
    expect(byTestId('reorder-admin-offices')).toBeNull()

    await view.act(async () => button('Edit Live office')!.click())
    expect(byTestId('publish-note-live')).not.toBeNull()
    expect(byTestId('save-admin-offices')).toBeNull()
  })

  it('without Publish, saves a new item as a draft', async () => {
    const view = await render(EDITOR)
    await view.act(async () => byTestId('add-admin-offices')!.click())
    expect(byTestId('publish-note-draft')).not.toBeNull()
    expect(document.querySelector('[role="switch"]')).toBeNull()
    await view.act(async () => byTestId('save-admin-offices')!.click())
    expect(view.create).toHaveBeenCalledWith(expect.objectContaining({ isPublished: false }))
  })

  it('with Publish, offers everything', async () => {
    await render(PUBLISHER)
    for (const label of ['Edit Live office', 'Delete Live office']) expect(button(label)).not.toBeNull()
    expect(byTestId('reorder-admin-offices')).not.toBeNull()
  })

  it('treats a type that cannot be a draft as already on the website', async () => {
    const view = await render(EDITOR, [{ id: 'a', name: 'An author' }], [fields[0]!])
    expect(byTestId('add-admin-offices')).not.toBeNull()
    expect(button('Delete An author')).toBeNull()
    await view.act(async () => button('Edit An author')!.click())
    expect(byTestId('save-admin-offices')).toBeNull()
  })
})
