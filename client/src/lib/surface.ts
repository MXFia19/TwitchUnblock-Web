// Orquestación de transitions.dev para menús, modales y avisos: el snippet
// de JS de cada referencia (05-menu-dropdown, 06-modal, 22-toast), adaptado a
// elementos que abre el motor con `hidden` o el navegador con `popover`.

type Kind = 'dropdown' | 'modal' | 'toast'

const CLOSE_VAR: Record<Kind, string> = {
  dropdown: '--dropdown-close-dur',
  modal: '--modal-close-dur',
  toast: '--toast-close',
}
const timers = new WeakMap<Element, number>()

const closeMs = (kind: Kind) =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue(CLOSE_VAR[kind])) || 150

export function openSurface(el: HTMLElement) {
  clearTimeout(timers.get(el))
  el.classList.remove('is-closing')
  // Reflow: fija el estado previo para que `.is-open` tenga desde dónde animar.
  void el.offsetWidth
  el.classList.add('is-open')
}

export function closeSurface(el: HTMLElement, kind: Kind) {
  if (!el.classList.contains('is-open')) return
  el.classList.remove('is-open')
  el.classList.add('is-closing')
  clearTimeout(timers.get(el))
  timers.set(el, window.setTimeout(() => el.classList.remove('is-closing'), closeMs(kind)))
}

/** Panel del motor que se muestra y oculta con el atributo `hidden`. */
export function followHidden(el: HTMLElement | null, kind: Kind, origin?: string) {
  if (!el) return
  el.classList.add(`t-${kind}`)
  if (origin) el.dataset.origin = origin
  if (!el.hidden) el.classList.add('is-open')
  const sync = () => (el.hidden ? closeSurface(el, kind) : openSurface(el))
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['hidden'] })
}

/** Menú con `popover` nativo: el navegador abre, cierra, Esc y clic fuera;
 *  aquí solo se ponen las clases de la transición. Va como `ref` de React. */
export function popoverDropdown(el: HTMLElement | null) {
  if (!el) return
  const onBefore = (e: Event) => {
    if ((e as ToggleEvent).newState === 'closed') closeSurface(el, 'dropdown')
  }
  const onToggle = (e: Event) => {
    if ((e as ToggleEvent).newState === 'open') openSurface(el)
  }
  el.addEventListener('beforetoggle', onBefore)
  el.addEventListener('toggle', onToggle)
  return () => {
    el.removeEventListener('beforetoggle', onBefore)
    el.removeEventListener('toggle', onToggle)
  }
}

/** Card resize (01-card-resize): una caja `.t-resize` sigue el alto de su único
 *  hijo. Al abrirse toma el alto de golpe (de `auto` no hay transición) y de
 *  ahí en adelante lo anima. Va como `ref` de React. */
export function resizeToContent(el: HTMLElement | null) {
  const content = el?.firstElementChild
  if (!el || !(content instanceof HTMLElement)) return
  const observer = new ResizeObserver(() => {
    // Cerrado mide 0: vuelve a `auto` para la próxima vez que se abra.
    el.style.height = content.offsetHeight ? `${content.offsetHeight}px` : ''
  })
  observer.observe(content)
  return () => observer.disconnect()
}

/** El aviso del motor (util.js `toast`) reescribe su `className` entero en
 *  cada aviso. Lo creamos antes para observarlo y traducir `show` a las
 *  clases de 22-toast. */
export function adoptEngineToast() {
  const el = document.createElement('div')
  el.id = 'toast'
  el.setAttribute('role', 'status')
  el.className = 'toast t-toast'
  document.body.appendChild(el)
  const sync = () => {
    if (!el.classList.contains('t-toast')) el.classList.add('t-toast')
    el.classList.toggle('is-open', el.classList.contains('show'))
  }
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['class'] })
}
