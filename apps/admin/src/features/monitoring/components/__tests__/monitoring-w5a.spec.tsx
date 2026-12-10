import { describe, expect, it } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { within } from '@testing-library/dom'
// @ts-expect-error jsdom has no installed @types package in this workspace
import { JSDOM } from 'jsdom'
import { renderToStaticMarkup } from 'react-dom/server'
import { ErrorsDashboard } from '../errors-dashboard'
import { MetricCard } from '../metric-card'

describe('ErrorsDashboard table semantics (A3)', () => {
  it('renders errors inside a real Table with a keyboard-reachable button named after the error in the first cell', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    queryClient.setQueryData(['monitoring', 'errors', 'all', 1, 20], {
      data: [
        {
          id: 'err-1',
          type: 'error',
          message: 'TypeError: Cannot read properties of undefined',
          page: '/services',
          timestamp: '2026-01-01T10:00:00Z',
          createdAt: '2026-01-01T10:00:00Z',
          context: {},
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    })

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <ErrorsDashboard />
      </QueryClientProvider>
    )

    const dom = new (JSDOM as unknown as new (markup: string) => { window: { document: Document } })(
      `<!doctype html><html><body>${html}</body></html>`
    )
    const { getByRole } = within(dom.window.document.body)

    const table = getByRole('table')
    const rows = within(table).getAllByRole('row')
    expect(rows.length).toBe(2)

    const firstBodyRowCells = within(rows[1]).getAllByRole('cell')
    const primaryButton = within(firstBodyRowCells[0]).getByRole('button', {
      name: 'TypeError: Cannot read properties of undefined',
    })
    expect(primaryButton).toBeTruthy()
    expect(html).not.toContain('grid-cols-12')
    expect(html).toContain('Rows per page')
  })
})

describe('MetricCard rating badge (A3)', () => {
  it('renders RatingBadge with the shared Badge primitive', () => {
    const goodHtml = renderToStaticMarkup(<MetricCard type='LCP' value={1500} />)
    expect(goodHtml).toContain('data-slot="badge"')
    expect(goodHtml).toContain('>Good<')
    expect(goodHtml).toContain('bg-emerald-500/15')

    const midHtml = renderToStaticMarkup(<MetricCard type='LCP' value={3000} />)
    expect(midHtml).toContain('data-slot="badge"')
    expect(midHtml).toContain('>Needs Improvement<')

    const poorHtml = renderToStaticMarkup(<MetricCard type='LCP' value={5000} />)
    expect(poorHtml).toContain('data-slot="badge"')
    expect(poorHtml).toContain('>Poor<')
    expect(poorHtml).toContain('bg-destructive')
  })
})
