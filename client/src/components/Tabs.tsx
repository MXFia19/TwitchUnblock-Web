import { useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn'
import { Avatar } from './Avatar'

type Tab = {
  label: string
  isCurrent?: boolean
  /** the channel's. a violet ring marks the one you hear */
  photo?: { src: string; isHeard: boolean }
} & ({ href: string } | { id: string; onPick: () => void })

type Props = {
  tabs: Tab[]
  label: string
  /** the whole width, in equal parts */
  isWide?: boolean
}

/** sliding tabs (16): links, or buttons with `onPick` */
export function Tabs({ tabs, label, isWide }: Props) {
  const nav = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  // four names in the chat's width
  const isTight = isWide && tabs.length > 3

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
    <nav ref={nav} aria-label={label} className={cn('relative isolate flex max-w-full overflow-x-auto rounded-full bg-panel p-1 ring-1 ring-inset ring-line', isWide ? 'w-full' : 'w-fit')}>
      <span ref={pill} aria-hidden="true" className="t-tabs-pill absolute inset-y-1 left-0 -z-10 rounded-full bg-raised" />
      {tabs.map((tab) => {
        const className = cn('flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 sm:px-4 text-sm font-medium text-muted transition-colors duration-150 hover:text-fg', isWide && 'min-w-0 flex-1 basis-0 justify-center px-1.5 sm:px-1.5', isTight && 'gap-1 px-1 text-xs sm:px-1', tab.isCurrent && 'text-fg')
        const content = <>{tab.photo && <Avatar src={tab.photo.src} name={tab.label} className={cn('size-5 text-[10px]', isTight && 'size-4', tab.photo.isHeard && 'ring-2 ring-accent-hi')} />}{isWide ? <span className="truncate">{tab.label}</span> : tab.label}</>
        return 'href' in tab
          ? <a key={tab.href} href={tab.href} aria-current={tab.isCurrent ? 'page' : undefined} className={className}>{content}</a>
          : <button key={tab.id} type="button" onClick={tab.onPick} title={isWide ? tab.label : undefined} aria-current={tab.isCurrent ? 'true' : undefined} className={className}>{content}</button>
      })}
    </nav>
  )
}
