// transitions for what the Connect extension draws in the chat
import { ui } from '../i18n'
import { cssEase, isStill } from './chat-motion'
import { cssMs } from '../lib/cssMs'
import { closeSurface } from '../lib/surface'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & { stick: boolean; scrollToBottom: () => void }

type Cards = NonNullable<EngineChat['cx']> & {
  closeRewards: () => void
  renderRewards: () => void
  rw: { step: 'list' | 'confirm' | 'sending' }
}

export function connectMotion(view: EngineChat, rewards: HTMLElement, events: HTMLElement, drops: HTMLElement) {
  if (!view.cx) return
  const cx = view.cx as Cards
  rewardsPanel(rewards, cx)
  resizeCards(events, drops, view as Internals)
}

/** the list and the reward to confirm are two pages side by side (08) */
function rewardsPanel(box: HTMLElement, cx: Cards) {
  // the engine empties the panel on close: its content stays until it has faded
  const close = cx.closeRewards.bind(cx)
  cx.closeRewards = () => {
    const content = box.hidden ? [] : [...box.childNodes]
    const wait = cssMs('--dropdown-close-dur')
    // before it hides: chrome skips the transition when the focus was inside
    closeSurface(box, 'dropdown')
    close()
    if (!content.length) return
    box.replaceChildren(...content)
    setTimeout(() => { if (box.hidden) box.replaceChildren() }, wait)
  }

  let wasList = true
  const render = cx.renderRewards.bind(cx)
  cx.renderRewards = () => {
    render()
    const isList = cx.rw.step === 'list'
    if (isList === wasList) return
    wasList = isList
    const page = box.querySelector('.cx-rw-list')
    if (box.hidden || !page || isStill()) return
    page.animate(
      [{ opacity: 0, transform: `translateX(calc(var(--page-slide-distance) * ${isList ? -1 : 1}))`, filter: 'blur(var(--page-blur))' }, {}],
      { duration: cssMs('--page-slide-dur'), easing: cssEase('--page-slide-ease') },
    )
  }
}

/** card resize (01): bets, polls and drops grow and shrink with what they show */
function resizeCards(events: HTMLElement, drops: HTMLElement, chat: Internals) {
  const heights = new WeakMap<HTMLElement, number>()
  const running = new WeakMap<HTMLElement, Animation>()

  const resize = (card: HTMLElement) => {
    const run = running.get(card)
    const from = run?.playState === 'running' ? card.offsetHeight : heights.get(card)
    run?.cancel()
    const to = card.offsetHeight
    heights.set(card, to)
    if (!from || !to || from === to || isStill()) return
    running.set(card, card.animate(
      [{ height: `${from}px`, overflow: 'clip' }, { height: `${to}px`, overflow: 'clip' }],
      { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') },
    ))
    // as with the modes (chat-motion.ts)
    if (chat.stick) chat.scrollToBottom()
  }

  const observer = new MutationObserver(() => {
    const note = events.querySelector('.cx-note a')
    const text = ui('pointsNeedLogin')
    if (note && note.textContent !== text) note.textContent = text
    for (const card of events.querySelectorAll<HTMLElement>('.chat-pred, .chat-tpoll')) resize(card)
    resize(drops)
  })
  const changes = { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] }
  observer.observe(events, changes)
  observer.observe(drops, changes)
}
