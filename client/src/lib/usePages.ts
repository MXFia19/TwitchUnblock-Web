import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Page } from '../engine'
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

/** Lista que llega por páginas con un cursor opaco del motor. `load` debe ser
 *  estable (función de módulo o useCallback); con null espera. Las páginas a
 *  veces repiten un elemento que cambió de puesto: `idOf` los filtra. */
export function usePages<T>(load: Loader<T> | null, idOf: (t: T) => string): Pages<T> {
  const firstLoad = useMemo(() => (load ? () => load(null) : null), [load])
  const first = useAsync(firstLoad)
  const [more, setMore] = useState<Page<T> | null>(null)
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

  const loadMore = useCallback(() => {
    if (!load || !cursor || busy.current) return
    busy.current = true
    setIsLoadingMore(true)
    setHasMoreError(false)
    load(cursor)
      .then((p) => {
        // Páginas que solo repiten lo que ya está: a la segunda se da por
        // terminada, o el scroll infinito las pediría sin parar.
        const known = new Set(itemsRef.current.map(idOf))
        emptyRuns.current = p.items.some((t) => !known.has(idOf(t))) ? 0 : emptyRuns.current + 1
        const next = emptyRuns.current >= MAX_EMPTY_RUNS ? null : p.cursor
        setMore((m) => ({ items: [...(m?.items ?? []), ...p.items], cursor: next }))
      })
      .catch(() => setHasMoreError(true))
      .finally(() => { busy.current = false; setIsLoadingMore(false) })
  }, [cursor, load, idOf])

  return { first, items, hasMore: Boolean(cursor), isLoadingMore, hasMoreError, loadMore }
}
