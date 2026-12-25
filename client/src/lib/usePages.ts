import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Page } from '../engine'
import { keep, recall } from './keep'
import { useAsync, type Async } from './useAsync'

export type Pages<T> = {
  first: Async<unknown>
  items: T[]
  hasMore: boolean
  isLoadingMore: boolean
  hasMoreError: boolean
  loadMore: () => void
}

const MAX_EMPTY_RUNS = 2

type Loader<T> = (cursor: unknown) => Promise<Page<T>>

/** `load` must be stable. `key` keeps what was loaded, the next pages too */
export function usePages<T>(load: Loader<T> | null, idOf: (t: T) => string, key?: string): Pages<T> {
  const moreKey = key && `${key}+`
  const firstLoad = useMemo(() => (load ? () => load(null) : null), [load])
  const first = useAsync(firstLoad, { key })
  const [more, setMore] = useState<Page<T> | null>(() => (recall(key) ? recall<Page<T>>(moreKey) ?? null : null))
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMoreError, setHasMoreError] = useState(false)
  const busy = useRef(false)
  const emptyRuns = useRef(0)

  const head = first.status === 'ready' ? first.data : null
  const cursor = more ? more.cursor : head?.cursor ?? null
  const seen = new Set<string>()
  const items = [...(head?.items ?? []), ...(more?.items ?? [])].filter((t) => !seen.has(idOf(t)) && Boolean(seen.add(idOf(t))))

  const itemsRef = useRef(items)
  useEffect(() => { itemsRef.current = items })
  const moreNow = useRef(more)

  const loadMore = useCallback(() => {
    if (!load || !cursor || busy.current) return
    busy.current = true
    setIsLoadingMore(true)
    setHasMoreError(false)
    // a copy: the engine notes in it what it already brought
    load(structuredClone(cursor))
      .then((p) => {
        const known = new Set(itemsRef.current.map(idOf))
        emptyRuns.current = p.items.some((t) => !known.has(idOf(t))) ? 0 : emptyRuns.current + 1
        const next = emptyRuns.current >= MAX_EMPTY_RUNS ? null : p.cursor
        // kept here: the page may be gone by now
        moreNow.current = { items: [...(moreNow.current?.items ?? []), ...p.items], cursor: next }
        if (moreKey) keep(moreKey, moreNow.current)
        setMore(moreNow.current)
      })
      .catch(() => setHasMoreError(true))
      .finally(() => { busy.current = false; setIsLoadingMore(false) })
  }, [cursor, load, idOf, moreKey])

  return { first, items, hasMore: Boolean(cursor), isLoadingMore, hasMoreError, loadMore }
}
