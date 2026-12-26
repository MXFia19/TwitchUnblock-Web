import { useEffect, useRef, type ReactNode } from 'react'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import { popoverDropdown } from '../lib/surface'
import { useWidthOf } from '../lib/useWidthOf'
import { Icon } from './Icon'

const GAP_PX = 6
const MARGIN_PX = 16

function place(menu: HTMLElement, trigger: HTMLElement, fullHeight: number) {
  const r = trigger.getBoundingClientRect()
  const below = innerHeight - r.bottom - GAP_PX - MARGIN_PX
  const above = r.top - GAP_PX - MARGIN_PX
  // tv mode has bigger text
  const full = fullHeight * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
  const isUp = below < full && above > below
  const isOver = Math.max(above, below) < full
  menu.dataset.origin = isUp ? 'bottom-right' : 'top-right'
  const page = document.documentElement.clientWidth
  const width = parseFloat(getComputedStyle(menu).width) || 0
  Object.assign(menu.style, {
    right: `${Math.min(page - r.right, page - width - MARGIN_PX)}px`,
    top: isOver ? `${Math.max(MARGIN_PX, innerHeight - MARGIN_PX - full)}px` : isUp ? 'auto' : `${r.bottom + GAP_PX}px`,
    bottom: isUp && !isOver ? `${innerHeight - r.top + GAP_PX}px` : 'auto',
    maxHeight: `${Math.min(full, innerHeight - 2 * MARGIN_PX)}px`,
  })
}

// once closed it leaves the top layer, and is placed from the account menu
function holdPlace(menu: HTMLElement) {
  const frame = menu.parentElement?.closest('.t-dropdown')
  if (!frame) return
  const f = frame.getBoundingClientRect()
  const m = menu.getBoundingClientRect()
  Object.assign(menu.style, {
    right: `${f.right - frame.clientLeft - m.right}px`,
    top: `${m.top - f.top - frame.clientTop}px`,
    bottom: 'auto',
  })
}

type Props = {
  id: string
  icon: IconName
  label: string
  value: ReactNode
  /** px at the usual text size, tall enough for all of it */
  fullHeight: number
  /** a button of its own, not a row of a menu: its size */
  pill?: string
  /** a pill whose text does not fit on small screens tells it with its color */
  isOn?: boolean
  className?: string
  children: ReactNode
}

export function SubMenu({ id, icon, label, value, fullHeight, pill, isOn, className, children }: Props) {
  const trigger = useWidthOf(pill ? String(value) : '')
  const menu = useRef<HTMLDivElement>(null)

  // the menu would drift from its button
  useEffect(() => {
    const onScroll = (e: Event) => {
      const list = e.target
      if (!(list instanceof Element) || !trigger.current || !list.contains(trigger.current) || !menu.current?.matches(':popover-open')) return
      // it scrolled because a row under it left, not by hand: follow the button
      if (list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 1) place(menu.current, trigger.current, fullHeight)
      else menu.current.hidePopover()
    }
    document.addEventListener('scroll', onScroll, true)
    return () => document.removeEventListener('scroll', onScroll, true)
  }, [fullHeight, trigger])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        title={pill && label}
        aria-label={pill && `${label}: ${value}`}
        className={pill
          ? cn('press flex shrink-0 items-center gap-2 overflow-clip rounded-full bg-surface text-sm font-medium shadow-field hover:bg-raised', pill)
          : 'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium'}
      >
        <Icon name={icon} className={cn('size-[18px] shrink-0 text-muted', isOn && 'text-accent-hi')} />
        {pill
          ? <span key={String(value)} className="max-w-28 truncate transition-opacity duration-200 starting:opacity-0 max-lg:hidden">{isOn ? value : label}</span>
          : <><span className="flex-1">{label}</span><span className="text-muted">{value}</span></>}
        <Icon name="chevron-down" className={cn('size-4 shrink-0 text-muted', pill && 'max-lg:hidden')} />
      </button>
      <div
        id={id}
        ref={(el) => { menu.current = el; return popoverDropdown(el) }}
        popover="auto"
        onBeforeToggle={(e) => {
          if (e.newState !== 'closed') {
            if (trigger.current) place(e.currentTarget, trigger.current, fullHeight)
            return
          }
          // a nested popover does not give the focus back by itself
          if (e.currentTarget.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true })
          holdPlace(e.currentTarget)
        }}
        onToggle={(e) => { if (pill && e.newState === 'open') e.currentTarget.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }) }}
        className={cn('t-dropdown fixed inset-auto m-0 overflow-hidden rounded-xl border border-line-strong bg-surface p-0 text-fg shadow-float', className)}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="max-h-[inherit] overflow-y-auto overscroll-contain p-1.5">{children}</div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </>
  )
}
