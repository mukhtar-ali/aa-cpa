// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { within } from '@testing-library/dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { getDefaultSeoContent, SeoPage } from '@repo/shared'
import { PAGE_KEYS, PageSeoForm } from './page-seo-form'

vi.mock('@/lib/seo-api', () => ({
  getSeo: vi.fn(async () => ({ content: getDefaultSeoContent() })),
  updateSeo: vi.fn(async () => ({ content: getDefaultSeoContent() })),
}))

vi.mock('@/components/ui/select', () => ({
  Select: ({ value, children }: { value?: string; children?: ReactNode }) => (
    <div data-testid='page-selector' data-value={value}>
      {children}
    </div>
  ),
  SelectTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectGroup: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div role='listbox'>{children}</div>,
  SelectItem: ({ value, children }: { value: string; children?: ReactNode }) => (
    <div role='option' data-value={value}>
      {children}
    </div>
  ),
}))

function renderPageSeoForm(pageKey?: SeoPage) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  })
  const initialKey = pageKey ?? SeoPage.Home
  client.setQueryData(['site-settings', 'seo', initialKey], getDefaultSeoContent())

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PageSeoForm pageKey={pageKey} />
    </QueryClientProvider>,
  )
  const body = document.createElement('div')
  body.innerHTML = html
  return { html, body }
}

describe('PageSeoForm', () => {
  it('with pageKey: hides the page selector, shows fallback note, noindex switch, and snippet preview', () => {
    const { body } = renderPageSeoForm(SeoPage.Services)
    const view = within(body)

    expect(view.queryByTestId('page-selector')).toBeNull()
    expect(view.queryByText('Select page to configure SEO')).toBeNull()
    expect(
      view.getByText('Leave a field empty to use the site-wide default from Settings → SEO settings.'),
    ).toBeTruthy()
    expect(view.getByText('Google search snippet preview (AR)')).toBeTruthy()
    expect(view.getByText('https://aacpa.sa › ar › services')).toBeTruthy()
    expect(view.getByRole('switch', { name: /exclude from search \(noindex\)/i })).toBeTruthy()
    expect(body.querySelector('textarea')).toBeTruthy()
  })

  it('without pageKey: renders the page selector listing all 10 pages', () => {
    const { body } = renderPageSeoForm()
    const view = within(body)

    expect(view.getByTestId('page-selector')).toBeTruthy()
    expect(view.getByText('Select page to configure SEO')).toBeTruthy()
    expect(
      view.queryByText('Leave a field empty to use the site-wide default from Settings → SEO settings.'),
    ).toBeNull()

    const options = view.getAllByRole('option')
    expect(options).toHaveLength(10)
    expect(options.map((el) => el.getAttribute('data-value'))).toEqual(Object.values(SeoPage))
    expect(PAGE_KEYS).toHaveLength(10)
    expect(view.getByText('Google search snippet preview (AR)')).toBeTruthy()
    expect(view.getByRole('switch', { name: /exclude from search \(noindex\)/i })).toBeTruthy()
  })
})
