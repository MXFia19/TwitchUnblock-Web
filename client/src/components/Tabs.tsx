import { useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn'
import { Avatar } from './Avatar'

type Tab = {
  label: string
  isCurrent?: boolean
  /** the channel's. a violet ring marks the one you hear */
  photo?: { src: string; isHeard: boolean }
} & ({ href: string } | { id: string; onPick: () => void })

/** sliding tabs (16): links, or buttons with `onPick` */
export function Tabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  const nav = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const el = pill.current
    const current = nav.current?.querySelector<HTMLElement>('[aria-current]')
    if (!el || !current) return
    const place = () => {
      el.style.width = `${current.offsetWidth}px`
      el.style.transform = `translateX(${current.offsetLeft}px)`
      // on phones they do not all fit
      nav.current?.scrollTo({ left: current.offsetLeft - current.offsetWidth })
    }
    // the first position and any resize are not animated
    const observer = new ResizeObserver(() => {
      // it also reports when it starts, with the pill already on its way
      if (el.style.width === `${current.offsetWidth}px`) return
      el.style.transition = 'none'
      place()
      void el.offsetWidth
      el.style.transition = ''
    })
    if (el.style.width) place()
    observer.observe(current)
    return () => observer.disconnect()
  })

  return (
    <nav ref={nav} aria-label={label} className="relative isolate flex w-fit max-w-full overflow-x-auto rounded-full bg-panel p-1 ring-1 ring-inset ring-line">
      <span ref={pill} aria-hidden="true" className="t-tabs-pill absolute inset-y-1 left-0 -z-10 rounded-full bg-raised" />
      {tabs.map((tab) => {
        const className = cn('flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 sm:px-4 text-sm font-medium text-muted transition-colors duration-150 hover:text-fg', tab.photo && 'gap-2 pl-1.5 sm:pl-1.5 sm:pr-3', tab.isCurrent && 'text-fg')
        const content = <>{tab.photo && <Avatar src={tab.photo.src} name={tab.label} className={cn('size-5 text-[10px]', tab.photo.isHeard && 'ring-2 ring-accent-hi')} />}{tab.label}</>
        return 'href' in tab
          ? <a key={tab.href} href={tab.href} aria-current={tab.isCurrent ? 'page' : undefined} className={className}>{content}</a>
          : <button key={tab.id} type="button" onClick={tab.onPick} aria-current={tab.isCurrent ? 'true' : undefined} className={className}>{content}</button>
      })}
    </nav>
  )
}
