import { useEffect, useRef, useState } from 'react'
import { t, ui } from '../i18n'
import { cssMs } from '../lib/cssMs'
import type { Pages } from '../lib/usePages'

export function LoadMore({ pages: c }: { pages: Pages<unknown> }) {
  const end = useRef<HTMLDivElement>(null)
  const { hasMore, hasMoreError, isLoadingMore, loadMore } = c
  // new cards while the first page fades in froze Safari
  const [isSettled, setSettled] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), cssMs('--reveal-dur') + 200)
    return () => clearTimeout(id)
  }, [])
  // observes again after each page, in case the end is still in view
  useEffect(() => {
    if (!end.current || !isSettled || !hasMore || hasMoreError || isLoadingMore) return
    // the margin only counts against what scrolls, which is <main>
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
