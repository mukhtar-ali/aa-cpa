import { describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { ResourceManager } from '../ResourceManager'

vi.mock('@/components/upload/upload-tracker', () => ({
  useUploading: () => false,
}))

// Static rendering cannot see a signed-in user: these tests look as someone who may do everything.
vi.mock('@/hooks/use-area-access', () => ({
  useAreaAccess: () => ({ view: true, create: true, update: true, delete: true, publish: true, export: true, erase: true, canChange: () => true }),
}))

type SampleItem = {
  id: string
  title: string
  isPublished: boolean
  publishedAt?: string | null
}

describe('ResourceManager publication status badges', () => {
  it('shows Scheduled for future publishedAt, Published (success variant) for live items, and Draft for unpublished', () => {
    const items: SampleItem[] = [
      { id: '1', title: 'Scheduled item', isPublished: true, publishedAt: '2099-01-01T00:00:00Z' },
      { id: '2', title: 'Live item', isPublished: true, publishedAt: '2020-01-01T00:00:00Z' },
      { id: '3', title: 'Draft item', isPublished: false, publishedAt: null },
    ]

    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    queryClient.setQueryData(['test-articles'], items)

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <ResourceManager
          noun='article'
          area='news'
          queryKey='test-articles'
          fields={[]}
          list={vi.fn(async () => items)}
          create={vi.fn()}
          update={vi.fn()}
          remove={vi.fn()}
          itemTitle={(item) => item.title}
        />
      </QueryClientProvider>
    )

    // the first table row is the header
    const rowMatches = [...html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)].map((m) => m[0]).slice(1)
    expect(rowMatches).toHaveLength(3)

    expect(rowMatches[0]).toContain('Scheduled item')
    expect(rowMatches[0]).toContain('data-slot="badge"')
    expect(rowMatches[0]).toContain('>Scheduled<')

    expect(rowMatches[1]).toContain('Live item')
    expect(rowMatches[1]).toContain('data-slot="badge"')
    expect(rowMatches[1]).toContain('bg-emerald-500/15')
    expect(rowMatches[1]).toContain('>Published<')

    expect(rowMatches[2]).toContain('Draft item')
    expect(rowMatches[2]).toContain('data-slot="badge"')
    expect(rowMatches[2]).toContain('bg-secondary')
    expect(rowMatches[2]).toContain('>Draft<')

    // A4: Delete button has destructive styling and Add button sits in the top row
    expect(rowMatches[0]).toContain('text-destructive')
    expect(html).toContain('data-testid="add-test-articles"')
  })

  it('renders EmptyState when there are no items', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    queryClient.setQueryData(['test-empty'], [])

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <ResourceManager
          noun='service'
          area='services'
          queryKey='test-empty'
          fields={[]}
          list={vi.fn(async () => [])}
          create={vi.fn()}
          update={vi.fn()}
          remove={vi.fn()}
          itemTitle={() => ''}
        />
      </QueryClientProvider>
    )

    expect(html).toContain('Nothing here yet')
    expect(html).toContain('Add your first service to get started.')
  })
})
