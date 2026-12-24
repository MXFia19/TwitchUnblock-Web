import { useEffect, useRef, useState } from 'react'
import { t, ui } from '../i18n'
import { cssMs } from '../lib/cssMs'
import type { Pages } from '../lib/usePages'

/** infinite scroll. on failure it leaves a retry button in place */
export function LoadMore({ pages: c }: { pages: Pages<unknown> }) {
  const end = useRef<HTMLDivElement>(null)
  const { hasMore, hasMoreError, isLoadingMore, loadMore } = c
  // the first page appears before asking for another: new cards halfway froze its fade in safari
  const [isSettled, setSettled] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), cssMs('--reveal-dur') + 200)
    return () => clearTimeout(id)
  }, [])
  // observe again after each page: if the end is still in view, load another
  useEffect(() => {
    if (!end.current || !isSettled || !hasMore || hasMoreError || isLoadingMore) return
    // <main> is what scrolls: the margin only counts against it
    const ahead = { root: end.current.closest('main'), rootMargin: '800px 0px' }
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) loadMore() }, ahead)
    io.observe(end.current)
    return () => io.disconnect()
  }, [isSettled, hasMore, hasMoreError, isLoadingMore, loadMore])
  if (!hasMore) return null
  return (
    <div ref={end} className="mt-6 flex justify-center">
      {hasMoreError ? (
        <button type="button" onClick={loadMore} className="press cursor-pointer rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">
          {ui('retry')}
        </button>
      ) : (
        <span className="text-sm text-muted" role="status">{isLoadingMore ? t('loading') : ''}</span>
      )}
    </div>
  )
}
