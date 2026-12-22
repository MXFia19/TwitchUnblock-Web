import { useEffect, useRef } from 'react'
import { t, ui } from '../i18n'
import type { Pages } from '../lib/usePages'

/** Scroll infinito: al acercarse al final pide la siguiente página. Si falla,
 *  queda un botón para reintentar justo donde ocurrió. */
export function LoadMore({ pages: c }: { pages: Pages<unknown> }) {
  const end = useRef<HTMLDivElement>(null)
  const { hasMore, hasMoreError, isLoadingMore, loadMore } = c
  // Se vuelve a observar al terminar cada página: si el final sigue a la
  // vista, pide otra. No en cada render, que repetía la petición.
  useEffect(() => {
    if (!end.current || !hasMore || hasMoreError || isLoadingMore) return
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) loadMore() }, { rootMargin: '800px 0px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [hasMore, hasMoreError, isLoadingMore, loadMore])
  if (!hasMore) return null
  return (
    <div ref={end} className="mt-6 flex justify-center">
      {hasMoreError ? (
        <button type="button" onClick={loadMore} className="press cursor-pointer rounded-lg bg-surface px-3 py-1.5 text-sm font-medium shadow-field hover:bg-raised">
          {ui('retry')}
        </button>
      ) : (
        <span className="text-sm text-muted" role="status">{isLoadingMore ? t('loading') : ''}</span>
      )}
    </div>
  )
}
