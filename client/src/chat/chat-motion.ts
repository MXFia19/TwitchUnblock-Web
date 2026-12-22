// Movimiento de los paneles del chat del motor (view.js), que los quita de
// golpe: transitions.dev para los emotes, el mensaje fijado y los avisos.
import type { EngineChat } from './engine-chat'

/** Lo que se envuelve del ChatView del motor. */
type Internals = EngineChat & {
  renderDrops: (card: unknown, fromCx?: boolean) => void
}

const CARDS = '.chat-raid, .chat-hype, .chat-pred, .chat-tpoll'

const cssMs = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 250
const cssEase = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'ease-out'
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function chatMotion(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!
  notices(q('.chat-events'), q('.chat-drops'), chat)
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
