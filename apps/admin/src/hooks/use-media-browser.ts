import { useState } from 'react'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { getMedia } from '@/lib/media-api'

/** Search, filter and the pictures themselves: the library screen and the picker in every image field. */
export function useMediaBrowser() {
  const [search, setSearch] = useState('')
  const [unused, setUnused] = useState(false)
  const q = useDebouncedValue(search.trim(), 300)
  const query = useInfiniteQuery({
    queryKey: ['media', q, unused],
    queryFn: ({ pageParam }) => getMedia({ q, unused, cursor: pageParam }),
    // The pictures stay while a new search loads.
    placeholderData: keepPreviousData,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  return { search, setSearch, unused, setUnused, query, items, total: query.data?.pages[0]?.total }
}

export type MediaBrowser = ReturnType<typeof useMediaBrowser>
