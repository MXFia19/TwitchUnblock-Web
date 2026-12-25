import { useCallback, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

/** a menu's list, with an arrow while there is more below */
export function MenuScroll({ children }: { children: ReactNode }) {
  const list = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  const watch = useCallback((content: HTMLDivElement | null) => {
    const el = content?.parentElement
    if (!el) return
    const measure = () => setHasMore(el.scrollTop + el.clientHeight < el.scrollHeight - 8)
    const sizes = new ResizeObserver(measure)
    sizes.observe(el)
    sizes.observe(content)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { sizes.disconnect(); el.removeEventListener('scroll', measure) }
  }, [])

  const moveDown = () => {
    const el = list.current!
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ top: el.clientHeight * 0.8, behavior: isStill ? 'auto' : 'smooth' })
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div ref={list} className="overflow-y-auto overscroll-contain p-2"><div ref={watch}>{children}</div></div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      <div className={cn('t-more pointer-events-none absolute inset-x-0 bottom-0 z-10 grid h-16 place-items-center pt-4', hasMore && 'is-on')}>
        <div className="absolute inset-0 bg-surface [-webkit-mask-image:linear-gradient(to_top,black_55%,transparent)]" />
        {/* only for the pointer: the keyboard already scrolls from row to row */}
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={moveDown} className="press relative grid size-8 place-items-center rounded-full bg-raised text-fg shadow-field">
          <Icon name="chevron-down" className="size-4" />
        </button>
      </div>
    </div>
  )
}
