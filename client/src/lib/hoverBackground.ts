import { animate } from 'motion/react'

/** El resorte de beUI para lo que se desliza de un sitio a otro. */
export const SPRING_LAYOUT = { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 } as const

/** SharedLayoutBg para lo que él no cubre: listas que no dibuja React (la
 *  tuerca del reproductor) o con cientos de filas (canales seguidos), donde
 *  pondría un elemento animado en cada una. Aquí hay una sola pastilla.
 *  `list` debe tener `relative isolate`. Devuelve la limpieza. */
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
    // Al entrar aparece ya en su fila; después se desliza.
    const spring = isShown && !isStill.matches ? SPRING_LAYOUT : { duration: 0 }
    animate(pill, { y: row.offsetTop, height: row.offsetHeight }, spring)
    fade(true)
  }
  const focused = () => list.querySelector(':focus-visible')

  const events = new AbortController()
  const on = { signal: events.signal }
  list.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') moveTo(e.target) }, on)
  list.addEventListener('pointerleave', () => { if (focused()) moveTo(focused()); else fade(false) }, on)
  list.addEventListener('focusin', (e) => { if (focused()) moveTo(e.target) }, on)
  list.addEventListener('focusout', () => { if (!list.matches(':hover')) fade(false) }, on)
  return () => { events.abort(); pill.remove() }
}
