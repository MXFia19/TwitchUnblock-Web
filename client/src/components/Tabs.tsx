import { useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn'

type Tab = { label: string; href: string; isCurrent?: boolean }

/** sliding tabs (16) */
export function Tabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  const nav = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const shown = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = pill.current
    const current = nav.current?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !current) return
    const place = (isSliding: boolean) => {
      const width = `${current.offsetWidth}px`
      const transform = `translateX(${current.offsetLeft}px)`
      // there, or on its way
      if (el.style.width === width && el.style.transform === transform) return
      if (!isSliding) el.style.transition = 'none'
      Object.assign(el.style, { width, transform })
      void el.offsetWidth
      el.style.transition = ''
      // on phones they do not all fit
      nav.current?.scrollTo({ left: current.offsetLeft - current.offsetWidth })
    }
    // it slides to another tab, and sticks to its own when the row changes around it
    place(Boolean(shown.current) && shown.current !== current)
    shown.current = current
    const observer = new ResizeObserver(() => place(false))
    observer.observe(current)
    return () => observer.disconnect()
  })

  return (
    <nav ref={nav} aria-label={label} className="relative isolate flex w-fit max-w-full overflow-x-auto rounded-full bg-panel p-1 ring-1 ring-inset ring-line">
      <span ref={pill} aria-hidden="true" className="t-tabs-pill absolute inset-y-1 left-0 -z-10 rounded-full bg-raised" />
      {tabs.map((tab) => (
        <a key={tab.href} href={tab.href} aria-current={tab.isCurrent ? 'page' : undefined} className={cn('press flex shrink-0 items-center rounded-full px-3 py-1.5 text-sm font-medium text-muted hover:text-fg sm:px-4', tab.isCurrent && 'text-fg')}>{tab.label}</a>
      ))}
    </nav>
  )
}
