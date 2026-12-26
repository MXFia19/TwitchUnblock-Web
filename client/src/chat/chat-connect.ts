import { ui } from '../i18n'
import { cssEase, isStill } from './chat-motion'
import { cssMs } from '../lib/cssMs'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & {
  stick: boolean
  scrollToBottom: () => void
  hidePicker: () => void
  refreshComposer: () => void
}

type Cards = NonNullable<EngineChat['cx']> & {
  toggleRewards: () => void
  closeRewards: () => void
  renderRewards: () => void
  rw: { step: 'list' | 'confirm' | 'sending'; input: string }
}

export function connectMotion(view: EngineChat, root: HTMLElement) {
  if (!view.cx) return
  const chat = view as Internals
  const cx = view.cx as Cards
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!
  placePoints(q, chat)
  rewardsPanel(q('.cx-rewards'), cx)
  oneAtATime(q('.cx-rewards'), q('.emote-picker'), cx, chat)
  resizeCards(q('.chat-events'), q('.chat-drops'), chat)
}

function placePoints(q: (sel: string) => HTMLElement, chat: Internals) {
  const [points, field, login] = [q('.cx-points'), q('.chat-input-row'), q('.chat-login')]
  const foot = document.createElement('div')
  foot.className = 'chat-foot'
  login.before(foot)
  foot.append(login, q('.chat-banned'))
  const place = () => {
    if (field.hidden) foot.append(points)
    else q('.chat-emote-btn').before(points)
  }
  const refresh = chat.refreshComposer.bind(chat)
  chat.refreshComposer = () => {
    refresh()
    place()
  }
  place()
}

function oneAtATime(box: HTMLElement, picker: HTMLElement, cx: Cards, chat: Internals) {
  const toggle = cx.toggleRewards.bind(cx)
  cx.toggleRewards = () => {
    if (!picker.hidden) chat.hidePicker()
    toggle()
  }
  document.addEventListener('pointerdown', (e) => {
    if (box.hidden || !(e.target instanceof Element) || e.target.closest('.cx-rewards, .cx-points')) return
    // a message being written or sent is not lost
    const { step, input } = cx.rw
    if (step === 'list' || (step === 'confirm' && !input)) cx.closeRewards()
  }, true)
}

function rewardsPanel(box: HTMLElement, cx: Cards) {
  box.dataset.origin = 'bottom-right'
  // the engine empties the panel on close: keep its content until it has faded
  const close = cx.closeRewards.bind(cx)
  cx.closeRewards = () => {
    const content = box.hidden ? [] : [...box.childNodes]
    const wait = cssMs('--dropdown-close-dur')
    close()
    if (!content.length) return
    box.replaceChildren(...content)
    setTimeout(() => { if (box.hidden) box.replaceChildren() }, wait)
  }

  let wasList = true
  let resize: Animation | null = null
  const render = cx.renderRewards.bind(cx)
  cx.renderRewards = () => {
    const from = box.childElementCount ? box.offsetHeight : 0
    render()
    resize?.cancel()
    const to = box.offsetHeight
    if (from && to && from !== to && !isStill()) {
      resize = box.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') })
    }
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
    // Safari moves the list's scroll when measuring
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
