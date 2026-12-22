// Movimiento de los paneles del chat del motor (view.js), que los quita de
// golpe: transitions.dev para los emotes, el mensaje fijado y los avisos.
import { ICONS } from '../icons'
import { followHidden } from '../lib/surface'
import type { EngineChat } from './engine-chat'

/** Lo que se envuelve del ChatView del motor. */
type Internals = EngineChat & {
  hidePicker: () => void
  renderDrops: (card: unknown, fromCx?: boolean) => void
  renderSync: (known: boolean, on: boolean, delay: number) => void
}

const CARDS = '.chat-raid, .chat-hype, .chat-pred, .chat-tpoll'

const cssMs = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 250
const cssEase = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'ease-out'
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function chatMotion(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!
  followHidden(q('.chat-rules'), 'toast')
  followHidden(q('.chat-info'), 'dropdown', 'bottom-center')
  emotePicker(q('.emote-picker'), q('.emote-tabs'), q('.emote-grid'), chat)
  pinnedMessage(q('.chat-pinned'))
  notices(q('.chat-events'), q('.chat-drops'), chat)
  syncChip(q('.chat-sync'), chat)
  // Los paneles que suben desde la redacción no pasan del alto de la lista.
  const list = q('.chat-list')
  new ResizeObserver(() => root.style.setProperty('--list-h', `${list.offsetHeight}px`)).observe(list)
}

/** Menu dropdown (05) y tabs sliding (16). */
function emotePicker(picker: HTMLElement, tabs: HTMLElement, grid: HTMLElement, chat: Internals) {
  followHidden(picker, 'dropdown', 'bottom-right')

  // El motor rehace los botones en cada cambio; la píldora es un ::before de
  // la barra y solo recibe a dónde ir. Recién abierto, aparece ya en su sitio.
  let isFresh = true
  const movePill = () => {
    const active = tabs.querySelector<HTMLElement>('.active')
    if (!active?.offsetWidth) return
    tabs.classList.toggle('is-still', isFresh)
    tabs.style.setProperty('--pill-x', `${active.offsetLeft}px`)
    tabs.style.setProperty('--pill-w', `${active.offsetWidth}px`)
    active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    void tabs.offsetWidth
    tabs.classList.remove('is-still')
    isFresh = false
  }
  new MutationObserver(movePill).observe(tabs, { childList: true })
  new ResizeObserver(movePill).observe(tabs)

  // El motor vacía la cuadrícula al cerrar: se vería el panel en blanco
  // mientras se desvanece. Se vacía cuando ya no se ve.
  chat.hidePicker = () => {
    picker.hidden = true
    isFresh = true
    setTimeout(() => { if (picker.hidden) grid.replaceChildren() }, cssMs('--dropdown-close-dur'))
  }
  // Clic fuera lo cierra, como a los demás menús. Al escribir sigue abierto.
  document.addEventListener('pointerdown', (e) => {
    if (picker.hidden || !(e.target instanceof Element)) return
    if (!e.target.closest('.emote-picker, .chat-input-row, .chat-info')) chat.hidePicker()
  }, true)
}

/** Card resize (01): el mensaje fijado crece y se encoge al desplegarlo. */
function pinnedMessage(pin: HTMLElement) {
  let isOpen = false
  let wasHidden = pin.hidden
  let resize: Animation | null = null

  const animate = () => {
    const panel = pin.querySelector<HTMLElement>('.pin-panel')
    if (!panel || isStill()) return
    const midway = resize?.playState === 'running' ? panel.offsetHeight : null
    resize?.cancel()
    // `is-folding`: el texto sigue en varias líneas mientras se encoge.
    pin.classList.remove('is-folding')
    const folded = isOpen ? pin.offsetHeight : panel.offsetHeight
    if (!isOpen) {
      pin.style.height = `${folded}px`
      pin.classList.add('is-folding')
    }
    const full = panel.offsetHeight
    const [from, to] = isOpen ? [midway ?? folded, full] : [midway ?? full, folded]
    const run = panel.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') })
    resize = run
    run.onfinish = () => {
      if (isOpen) return
      pin.classList.remove('is-folding')
      pin.style.height = ''
    }
  }

  new MutationObserver(() => {
    const nowOpen = !pin.hidden && pin.classList.contains('open')
    if (pin.hidden !== wasHidden) {
      wasHidden = pin.hidden
      if (pin.hidden) leaveAsToast(pin, pin)
      isOpen = nowOpen
      return
    }
    if (nowOpen === isOpen) return
    isOpen = nowOpen
    animate()
  }).observe(pin, { attributes: true, attributeFilter: ['hidden', 'class'] })
}

/** delay chip: turned off, it dims and its number swaps softly (34) to zero */
function syncChip(chip: HTMLElement, chat: Internals) {
  const icon = document.createElement('span')
  icon.className = 'sync-icon'
  icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS.clock}</svg>`
  const value = document.createElement('span')
  let wasOn: boolean | null = null

  const render = chat.renderSync.bind(chat)
  chat.renderSync = (known, on, delay) => {
    render(known, on, delay)
    if (!known) { wasOn = null; return }
    const s = on ? Math.round(delay) : 0
    value.textContent = `${s > 0 ? `−${s}` : '0'} s`
    if (!value.isConnected) chip.replaceChildren(icon, value)
    if (wasOn !== null && wasOn !== on && !isStill()) {
      value.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 250, easing: 'ease-in-out' })
    }
    wasOn = on
  }
}

/** Raid, Hype, predicciones y drops. */
function notices(events: HTMLElement, drops: HTMLElement, chat: Internals) {
  new MutationObserver((records) => {
    for (const node of records.flatMap((r) => [...r.removedNodes])) {
      // Fuera de `.chat-events`: el motor busca ahí sus tarjetas por clase y
      // tomaría la que se está yendo.
      if (node instanceof HTMLElement && node.matches(CARDS) && !node.isConnected) leaveAsToast(node, events)
    }
  }).observe(events, { childList: true })

  // Los drops se vacían en la misma llamada que los oculta.
  const render = chat.renderDrops.bind(chat)
  chat.renderDrops = (card, fromCx) => {
    if (!card && !drops.hidden) leaveAsToast(drops, drops)
    render(card, fromCx)
  }
}

/** Toast close (22): una copia de `card` se va hacia arriba, detrás de
 *  `after`, mientras su hueco se cierra. */
function leaveAsToast(card: HTMLElement, after: HTMLElement) {
  if (isStill() || !after.isConnected) return
  const ghost = card.cloneNode(true) as HTMLElement
  ghost.hidden = false
  ghost.classList.add('t-toast', 'is-open')
  const slot = document.createElement('div')
  slot.className = 'chat-leaving'
  slot.inert = true
  slot.setAttribute('aria-hidden', 'true')
  slot.append(ghost)
  after.after(slot)
  const duration = cssMs('--toast-close')
  slot.animate([{ height: `${slot.offsetHeight}px` }, { height: '0px' }], { duration, easing: cssEase('--toast-ease'), fill: 'forwards' })
  ghost.classList.remove('is-open')
  setTimeout(() => slot.remove(), duration)
}
