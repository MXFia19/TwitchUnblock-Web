import { motion } from 'motion/react'
import { useCallback, useRef, useState, type ReactNode, type RefObject } from 'react'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

export const RAIL_CARD = 'w-60 snap-start sm:w-72'

type Props = { id: string; title: string; href?: string; /** slides its cards when the list changes */ isMoving?: boolean; className?: string; children: ReactNode }

/** a row that scrolls sideways */
export function Rail({ id, title, href, isMoving, className, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const { isAtStart, isAtEnd, watch } = useEdges(scroller)
  return (
    <>
      <div className={cn('box-content flex h-9 items-center gap-1 px-4 md:px-14', className)}>
        <h2 id={id} title={title} className="me-auto truncate text-lg font-medium">
          {href ? <a href={href} className="transition-colors duration-150 hover:text-accent-hi">{title}</a> : title}
        </h2>
        {!(isAtStart && isAtEnd) && (
          <>
            <MoveButton isBack isDisabled={isAtStart} scroller={scroller} />
            <MoveButton isDisabled={isAtEnd} scroller={scroller} />
          </>
        )}
      </div>
      <motion.div
        ref={scroller}
        layoutScroll
        className={cn(
          'snap-x scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-1 pt-3 md:scroll-px-14 md:px-14',
          !isAtStart && 'ltr:mask-l-from-95% rtl:mask-r-from-95%',
          !isAtEnd && 'ltr:mask-r-from-95% rtl:mask-l-from-95%',
        )}
      >
        <ul ref={watch} data-moves={isMoving || undefined} className="relative flex w-max gap-4">{children}</ul>
      </motion.div>
    </>
  )
}

type MoveProps = { isBack?: boolean; isDisabled: boolean; scroller: RefObject<HTMLElement | null> }

function MoveButton({ isBack, isDisabled, scroller }: MoveProps) {
  const move = () => {
    const el = scroller.current
    if (!el) return
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    const forward = getComputedStyle(el).direction === 'rtl' ? -0.8 : 0.8
    el.scrollBy({ left: el.clientWidth * (isBack ? -forward : forward), behavior: isStill ? 'auto' : 'smooth' })
  }
  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-label={isBack ? ui('previous') : t('next')}
      onClick={move}
      className="press grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-fg disabled:pointer-events-none disabled:opacity-40 [@media(hover:none)]:hidden"
    >
      <Icon name={isBack ? 'chevron-left' : 'chevron-right'} className="rtl:-scale-x-100" />
    </button>
  )
}

function useEdges(scroller: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ isAtStart: true, isAtEnd: true })
  const watch = useCallback((list: HTMLElement | null) => {
    const el = scroller.current ?? list?.parentElement
    if (!list || !el) return
    const measure = () => {
      // negative from right to left
      const at = Math.abs(el.scrollLeft)
      const isAtStart = at < 2
      const isAtEnd = at + el.clientWidth > el.scrollWidth - 2
      setEdges((e) => (e.isAtStart === isAtStart && e.isAtEnd === isAtEnd ? e : { isAtStart, isAtEnd }))
    }
    const sizes = new ResizeObserver(measure)
    sizes.observe(el)
    sizes.observe(list)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { sizes.disconnect(); el.removeEventListener('scroll', measure) }
  }, [scroller])
  return { ...edges, watch }
}
