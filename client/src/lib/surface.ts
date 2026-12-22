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
