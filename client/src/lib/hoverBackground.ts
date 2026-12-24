/** offsetTop alone stops at the first positioned or contained parent, which can be the row's own item */
function topIn(list: HTMLElement, row: HTMLElement) {
  let top = 0
  for (let el: Element | null = row; el instanceof HTMLElement && el !== list; el = el.offsetParent) top += el.offsetTop
  return top
}

/** the row under an element: what matches, or else the list's own child */
function rowOf(list: HTMLElement, target: EventTarget | null, rows?: string) {
  if (!(target instanceof Element) || target === list) return null
  if (rows) return target.closest<HTMLElement>(rows)
  let row: Element | null = target
  while (row && row.parentElement !== list) row = row.parentElement
  return row as HTMLElement | null
}

/** beUI's shared layout background with a single pill, moved by css (transitions.css): springs run on
 *  the page's thread in safari. needs `relative isolate`, returns its cleanup */
export function hoverBackground(list: HTMLElement, className: string, rows?: string) {
  const pill = document.createElement(list.matches('ul') ? 'li' : 'div')
  pill.setAttribute('role', 'presentation')
  pill.setAttribute('aria-hidden', 'true')
  pill.className = `t-hover-bg pointer-events-none absolute top-0 -z-10 ${className}`
  list.prepend(pill)

  const moveTo = (target: EventTarget | null) => {
    const row = rowOf(list, target, rows)
    if (!row || !list.contains(row)) return
    pill.style.transform = `translateY(${topIn(list, row)}px)`
    pill.style.height = `${row.offsetHeight}px`
    if ('shown' in pill.dataset) return
    // appears on its row, then glides
    void pill.offsetWidth
    pill.dataset.shown = ''
  }
  const hide = () => { delete pill.dataset.shown }
  // a clicked row keeps the focus, but only tab lights it
  let tabbed: Element | null = null

  const events = new AbortController()
  const on = { signal: events.signal }
  list.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') moveTo(e.target) }, on)
  list.addEventListener('pointerleave', () => { if (tabbed) moveTo(tabbed); else hide() }, on)
  list.addEventListener('focusin', (e) => {
    tabbed = list.querySelector(':focus-visible')
    if (tabbed) moveTo(e.target)
  }, on)
  list.addEventListener('focusout', () => {
    tabbed = null
    if (!list.matches(':hover')) hide()
  }, on)
  // the rows changed under the pointer: the pill goes to the one that is there now
  const rowsChange = new MutationObserver(() => {
    if (!('shown' in pill.dataset)) return
    const target = tabbed ?? [...list.querySelectorAll(':hover')].at(-1) ?? null
    if (rowOf(list, target, rows)) moveTo(target)
    else hide()
  })
  rowsChange.observe(list, { childList: true, subtree: Boolean(rows) })
  return () => { events.abort(); rowsChange.disconnect(); pill.remove() }
}
