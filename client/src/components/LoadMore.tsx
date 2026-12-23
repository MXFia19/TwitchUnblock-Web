import { useEffect, useRef } from 'react'
import { t, ui } from '../i18n'
import type { Pages } from '../lib/usePages'

/** infinite scroll. on failure it leaves a retry button in place */
export function LoadMore({ pages: c }: { pages: Pages<unknown> }) {
  const end = useRef<HTMLDivElement>(null)
  const { hasMore, hasMoreError, isLoadingMore, loadMore } = c
  // observe again after each page: if the end is still in view, load another
  useEffect(() => {
    if (!end.current || !hasMore || hasMoreError || isLoadingMore) return
    // <main> is what scrolls: the margin only counts against it
    const ahead = { root: end.current.closest('main'), rootMargin: '800px 0px' }
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) loadMore() }, ahead)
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
