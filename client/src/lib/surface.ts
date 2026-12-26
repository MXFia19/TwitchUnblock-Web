// transitions.dev for surfaces opened by the engine (hidden) or the browser (popover)
import { cssMs } from './cssMs'

type Kind = 'dropdown' | 'toast'

const CLOSE_VAR: Record<Kind, string> = {
  dropdown: '--dropdown-close-dur',
  toast: '--toast-close',
}
const timers = new WeakMap<Element, number>()

export function openSurface(el: HTMLElement) {
  clearTimeout(timers.get(el))
  el.classList.remove('is-closing')
  // reflow, so .is-open has a state to animate from
  void el.offsetWidth
  el.classList.add('is-open')
}

export function closeSurface(el: HTMLElement, kind: Kind) {
  if (!el.classList.contains('is-open')) return
  el.classList.remove('is-open')
  el.classList.add('is-closing')
  clearTimeout(timers.get(el))
  timers.set(el, window.setTimeout(() => el.classList.remove('is-closing'), cssMs(CLOSE_VAR[kind])))
}

export function followHidden(el: HTMLElement | null, kind: Kind, origin?: string) {
  if (!el) return
  el.classList.add(`t-${kind}`)
  if (origin) el.dataset.origin = origin
  if (!el.hidden) el.classList.add('is-open')
  // close before it hides: once hidden, Chrome can skip the animation
  const { get, set } = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden')!
  Object.defineProperty(el, 'hidden', {
    get: () => get!.call(el),
    set: (isHidden) => {
      if (isHidden) closeSurface(el, kind)
      set!.call(el, isHidden)
    },
  })
  const sync = () => (el.hidden ? closeSurface(el, kind) : openSurface(el))
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['hidden'] })
}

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

export function openDialog(el: HTMLDialogElement) {
  el.removeAttribute('data-closing')
  if (el.open) return false
  el.showModal()
  return true
}

// fades before closing: only Chrome keeps a closed dialog on top meanwhile
export async function closeDialog(el: HTMLDialogElement) {
  if (!el.open || el.hasAttribute('data-closing')) return
  el.setAttribute('data-closing', '')
  await Promise.allSettled(el.getAnimations().map((a) => a.finished))
  if (el.hasAttribute('data-closing')) el.close()
}

/** card resize (01) */
export function resizeToContent(el: HTMLElement | null) {
  const content = el?.firstElementChild
  if (!el || !(content instanceof HTMLElement)) return
  const observer = new ResizeObserver(() => {
    // closed measures 0
    el.style.height = content.offsetHeight ? `${content.offsetHeight}px` : ''
  })
  observer.observe(content)
  return () => observer.disconnect()
}

// the engine rewrites the toast's className each time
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
