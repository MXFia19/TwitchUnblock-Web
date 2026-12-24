import { animate } from 'motion/react'

/** beUI's spring for things that glide */
export const SPRING_LAYOUT = { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 } as const

/** offsetTop alone stops at the first positioned or contained parent, which can be the row's own item */
function topIn(list: HTMLElement, row: HTMLElement) {
  let top = 0
  for (let el: Element | null = row; el instanceof HTMLElement && el !== list; el = el.offsetParent) top += el.offsetTop
  return top
}

/** SharedLayoutBg for lists React does not draw, or with hundreds of rows: a single pill.
 *  needs `relative isolate`, returns its cleanup */
export function hoverBackground(list: HTMLElement, rows: string, className: string) {
  const pill = document.createElement(list.matches('ul') ? 'li' : 'div')
  pill.setAttribute('role', 'presentation')
  pill.setAttribute('aria-hidden', 'true')
  pill.className = `pointer-events-none absolute top-0 -z-10 ${className}`
  pill.style.opacity = '0'
  list.prepend(pill)

  let isShown = false
  const isStill = matchMedia('(prefers-reduced-motion: reduce)')
  const fade = (shown: boolean) => {
    if (shown === isShown) return
    isShown = shown
    const blur = shown || isStill.matches ? 'blur(0px)' : 'blur(6px)'
    animate(pill, { opacity: Number(shown), filter: blur }, { duration: 0.2 })
  }
  const moveTo = (target: EventTarget | null) => {
    const row = target instanceof Element ? target.closest<HTMLElement>(rows) : null
    if (!row || !list.contains(row)) return
    // appears on its row, then glides
    const spring = isShown && !isStill.matches ? SPRING_LAYOUT : { duration: 0 }
    animate(pill, { y: topIn(list, row), height: row.offsetHeight }, spring)
    fade(true)
  }
  // a clicked row keeps the focus, but only tab lights it
  let tabbed: Element | null = null

  const events = new AbortController()
  const on = { signal: events.signal }
  list.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') moveTo(e.target) }, on)
  list.addEventListener('pointerleave', () => { if (tabbed) moveTo(tabbed); else fade(false) }, on)
  list.addEventListener('focusin', (e) => {
    tabbed = list.querySelector(':focus-visible')
    if (tabbed) moveTo(e.target)
  }, on)
  list.addEventListener('focusout', () => {
    tabbed = null
    if (!list.matches(':hover')) fade(false)
  }, on)
  return () => { events.abort(); pill.remove() }
}
