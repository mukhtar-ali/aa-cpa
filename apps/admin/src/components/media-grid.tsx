import { Images } from 'lucide-react'
import type { MediaAssetModel } from '@repo/shared'
import { EmptyState } from '@/components/empty-state'
import { LoadError } from '@/components/load-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { SearchInput } from '@/components/search-input'
import { Skeleton } from '@/components/ui/skeleton'
import type { MediaBrowser } from '@/hooks/use-media-browser'
import { useT } from '@/i18n/use-t'

type Props = {
  browser: MediaBrowser
  /** What pressing a picture does, and how that is announced. */
  onSelect: (asset: MediaAssetModel) => void
  actionLabel: 'media.open' | 'media.pick'
}

export function MediaGrid({ browser, onSelect, actionLabel }: Props) {
  const t = useT()
  const { search, setSearch, unused, setUnused, query, items, total } = browser
  return (
    <div className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center gap-3'>
        <SearchInput placeholder={t('media.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className='flex items-center gap-2 text-sm'>
          <Checkbox checked={unused} onCheckedChange={(checked) => setUnused(checked === true)} />
          {t('media.unusedOnly')}
        </label>
        {total !== undefined && (
          <span className='ms-auto text-sm text-muted-foreground' role='status'>
            {t('media.total', { count: total })}
          </span>
        )}
      </div>

      {query.isLoading ? (
        <Skeleton className='h-48 w-full' />
      ) : query.error ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <div className='rounded-md border'>
          <EmptyState icon={Images} title={t('media.empty')} />
        </div>
      ) : (
        <ul className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'>
          {items.map((asset) => (
            <li key={asset.id}>
              <button
                type='button'
                className='w-full flex flex-col gap-1 rounded-md border p-2 text-start hover:border-primary focus-visible:ring-2 focus-visible:ring-ring'
                aria-label={t(actionLabel, { name: asset.fileName })}
                data-testid={`media-${asset.id}`}
                onClick={() => onSelect(asset)}
              >
                <img src={asset.url} alt='' loading='lazy' className='h-28 w-full rounded bg-muted object-contain' />
                <span className='block truncate text-xs' dir='ltr'>
                  {asset.fileName}
                </span>
                <Badge className='self-start' variant={asset.usages.length ? 'secondary' : 'outline'}>
                  {asset.usages.length ? t('media.usedIn', { count: asset.usages.length }) : t('media.notUsed')}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button className='self-start' type='button' variant='outline' disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {t('common.loadMore')}
        </Button>
      )}
    </div>
  )
}
