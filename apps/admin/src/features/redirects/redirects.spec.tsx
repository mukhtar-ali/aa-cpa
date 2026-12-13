import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { within } from '@testing-library/dom'
// @ts-expect-error jsdom has no installed @types package in this workspace
import { JSDOM } from 'jsdom'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RedirectAdmin } from '@repo/shared'
import { Redirects } from './index'

const sampleRedirects: RedirectAdmin[] = [
  {
    id: 'r1',
    fromPath: '/old-page',
    toPath: '/new-page',
    type: 'permanent',
    source: 'manual',
    hits: 4,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
]

vi.mock('./api', () => ({
  redirectsApi: {
    list: vi.fn(async () => ({ items: sampleRedirects, total: sampleRedirects.length })),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    importCsv: vi.fn(),
    exportCsv: vi.fn(),
  },
}))

vi.mock('@/components/layout/header', () => ({
  Header: ({ children }: { children?: React.ReactNode }) => <header>{children}</header>,
}))
vi.mock('@/components/layout/main', () => ({
  Main: ({ children }: { children?: React.ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/components/search', () => ({ Search: () => null }))
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }))
vi.mock('@/components/config-drawer', () => ({ ConfigDrawer: () => null }))
vi.mock('@/components/profile-dropdown', () => ({ ProfileDropdown: () => null }))

// Static rendering cannot see a signed-in user: these tests look as someone who may do everything.
vi.mock('@/hooks/use-area-access', () => ({
  useAreaAccess: () => ({ view: true, create: true, update: true, delete: true, publish: true, export: true, erase: true, canChange: () => true }),
}))

describe('Redirects row action buttons', () => {
  it('gives each row edit and delete icon button an accessible name with the source path', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    queryClient.setQueryData(['redirects', 1, 10, '', 'all', 'all'], {
      items: sampleRedirects,
      total: sampleRedirects.length,
    })

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <Redirects />
      </QueryClientProvider>
    )

    const dom = new (JSDOM as unknown as new (markup: string) => { window: { document: Document } })(
      `<!doctype html><html><body>${html}</body></html>`
    )
    const { getByRole } = within(dom.window.document.body)

    const editButton = getByRole('button', { name: /edit redirect/i })
    expect(editButton.getAttribute('aria-label')).toBe('Edit redirect /old-page')

    const deleteButton = getByRole('button', { name: /delete redirect/i })
    expect(deleteButton.getAttribute('aria-label')).toBe('Delete redirect /old-page')

    // A1/A2: uses PageHeader h1, live search without Search submit button, and logical RTL classes
    const heading = getByRole('heading', { level: 1, name: 'Redirects' })
    expect(heading).toBeTruthy()
    expect(within(dom.window.document.body).queryByRole('button', { name: /^search$/i })).toBeNull()
    expect(html).toContain('start-2.5')
    expect(html).toContain('ps-8')
    expect(html).not.toMatch(/\b(mr|pl|left)-[0-9]/)
  })

  it('shows EmptyState when there are no redirects', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    queryClient.setQueryData(['redirects', 1, 10, '', 'all', 'all'], {
      items: [],
      total: 0,
    })

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <Redirects />
      </QueryClientProvider>
    )

    expect(html).toContain('No redirects found')
  })
})
