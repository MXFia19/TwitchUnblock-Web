// offsetTop stops at the first positioned or contained parent, even the row's own item
function topIn(list: HTMLElement, row: HTMLElement) {
  let top = 0
  for (let el: Element | null = row; el instanceof HTMLElement && el !== list; el = el.offsetParent) top += el.offsetTop
  return top
}

function rowOf(list: HTMLElement, target: EventTarget | null, rows?: string) {
  if (!(target instanceof Element) || target === list) return null
  if (rows) return target.closest<HTMLElement>(rows)
  let row: Element | null = target
  while (row && row.parentElement !== list) row = row.parentElement
  return row as HTMLElement | null
}

/** beUI's shared layout background, moved by css: Safari runs springs on the page's thread.
 *  the list needs `relative isolate` */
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

  const events = new AbortController()
  const on = { signal: events.signal }
  list.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') moveTo(e.target) }, on)
  list.addEventListener('pointerleave', hide, on)
  // the rows can change under a still pointer
  const rowsChange = new MutationObserver(() => {
    if (!('shown' in pill.dataset)) return
    const target = [...list.querySelectorAll(':hover')].at(-1) ?? null
    if (rowOf(list, target, rows)) moveTo(target)
    else hide()
  })
  rowsChange.observe(list, { childList: true, subtree: Boolean(rows) })
  return () => { events.abort(); rowsChange.disconnect(); pill.remove() }
}
