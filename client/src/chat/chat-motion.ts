// the engine hides its panels at once, so they are animated from here
import { ICONS } from '../icons'
import { cssMs } from '../lib/cssMs'
import { followHidden } from '../lib/surface'
import { flatten, rollNumbers } from './chat-numbers'
import { cleanCommands, closeOutside, refreshSpin } from './chat-panels'
import { smoothResume } from './chat-scroll'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & {
  stick: boolean
  scrollToBottom: () => void
  hidePicker: () => void
  submit: () => void
  renderDrops: (card: unknown, fromCx?: boolean) => void
  renderModes: (modes: unknown) => void
  renderSync: (known: boolean, on: boolean, delay: number) => void
}

const CARDS = '.chat-raid, .chat-hype, .chat-pred, .chat-tpoll, .cx-note'

export const cssEase = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'ease-out'
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function chatMotion(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!
  followHidden(q('.chat-rules'), 'toast')
  followHidden(q('.chat-info'), 'dropdown', 'bottom-center')
  followHidden(q('.chat-suggest'), 'dropdown', 'bottom-left')
  emotePicker(q('.emote-picker'), q('.emote-tabs'), q('.emote-grid'), root.querySelector<HTMLInputElement>('.chat-input')!, chat)
  pinnedMessage(q('.chat-pinned'))
  notices(q('.chat-events'), q('.chat-drops'), chat)
  syncChip(q('.chat-sync'), chat)
  modeBadges(q('.chat-modes'), chat)
  smoothResume(q('.chat-list'), q('.chat-resume'), chat)
  rollNumbers(root, chat)
  refreshSpin(q('.chat-users'), chat)
  cleanCommands(q('.bot-cmds'))
  closeOutside(q('.bot-cmds'), q('.chat-cmds-btn'))
  closeOutside(q('.chat-users'), q('.chat-users-btn'))
  const list = q('.chat-list')
  new ResizeObserver(() => root.style.setProperty('--list-h', `${list.offsetHeight}px`)).observe(list)
}

function emotePicker(picker: HTMLElement, tabs: HTMLElement, grid: HTMLElement, input: HTMLInputElement, chat: Internals) {
  followHidden(picker, 'dropdown', 'bottom-right')

  // the engine rebuilds the tabs, so the pill is a ::before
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

  const drawn = keepTabs(tabs, grid)
  slideTabs(picker, tabs, grid)

  chat.hidePicker = () => {
    // read before hiding, or Chrome skips the transition
    const wait = cssMs('--dropdown-close-dur')
    picker.hidden = true
    isFresh = true
    drawn.clear()
    setTimeout(() => { if (picker.hidden) grid.replaceChildren() }, wait)
  }
  // a message that could not be sent stays in the input
  const { submit } = chat
  chat.submit = () => {
    const hadText = Boolean(input.value.trim())
    submit.call(chat)
    if (hadText && !input.value && !picker.hidden) chat.hidePicker()
  }
  document.addEventListener('pointerdown', (e) => {
    if (picker.hidden || !(e.target instanceof Element)) return
    if (!e.target.closest('.emote-picker, .chat-input-row, .chat-info')) chat.hidePicker()
  }, true)
}

// reuses unchanged nodes: Safari loads the images again when the engine redraws a tab
function keepTabs(tabs: HTMLElement, grid: HTMLElement) {
  const drawn = new Map<string, { html: string; nodes: ChildNode[] }>()
  const active = () => tabs.querySelector<HTMLElement>('.active')?.dataset.tab ?? ''
  tabs.addEventListener('click', () => drawn.set(active(), { html: grid.innerHTML, nodes: [...grid.childNodes] }), true)
  tabs.addEventListener('click', () => {
    const last = drawn.get(active())
    if (last && last.nodes[0] !== grid.firstChild && last.html === grid.innerHTML) grid.replaceChildren(...last.nodes)
  })
  return drawn
}

function slideTabs(picker: HTMLElement, tabs: HTMLElement, grid: HTMLElement) {
  let leaving: HTMLElement | null = null
  let side = 0

  const slide = (el: HTMLElement, from: number, to: number) => {
    const at = (x: number) => ({
      opacity: x ? 0 : 1,
      transform: `translateX(calc(var(--page-slide-distance) * ${x}))`,
      filter: `blur(${x ? 'var(--page-blur)' : '0px'})`,
    })
    return el.animate([at(from), at(to)], { duration: cssMs('--page-slide-dur'), easing: cssEase('--page-slide-ease') })
  }

  // capture: before the engine draws the other tab
  tabs.addEventListener('click', (e) => {
    side = 0
    const next = e.target instanceof Element && e.target.closest('[data-tab]')
    const active = tabs.querySelector('.active')
    if (!next || !active || next === active || isStill()) return
    const all = [...tabs.children]
    side = Math.sign(all.indexOf(next) - all.indexOf(active))
    leaving?.remove()
    const layer = document.createElement('div')
    layer.className = 'emote-grid is-leaving'
    layer.inert = true
    layer.style.top = `${grid.offsetTop}px`
    layer.style.height = `${grid.offsetHeight}px`
    const { scrollTop } = grid
    layer.append(...grid.childNodes)
    picker.append(layer)
    layer.scrollTop = scrollTop
    leaving = layer
  }, true)

  tabs.addEventListener('click', () => {
    const layer = leaving
    if (!side || !layer) return
    slide(layer, 0, -side).onfinish = () => {
      layer.remove()
      if (leaving === layer) leaving = null
    }
    slide(grid, side, 0)
  })
}

function pinnedMessage(pin: HTMLElement) {
  let isOpen = false
  let wasHidden = pin.hidden
  let resize: Animation | null = null

  const animate = () => {
    const panel = pin.querySelector<HTMLElement>('.pin-panel')
    if (!panel || isStill()) return
    const midway = resize?.playState === 'running' ? panel.offsetHeight : null
    resize?.cancel()
    pin.classList.remove('is-folding')
    const folded = isOpen ? pin.offsetHeight : panel.offsetHeight
    if (!isOpen) {
      pin.style.height = `${folded}px`
      // the text keeps its lines while it shrinks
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

function modeBadges(row: HTMLElement, chat: Internals) {
  const render = chat.renderModes.bind(chat)
  const badges = () => [...row.querySelectorAll<HTMLElement>('.chat-mode:not([inert])')]
  // the icon identifies the mode, its text can change
  const modeOf = (badge: HTMLElement) => badge.firstElementChild!.innerHTML
  const size = () => (row.hidden ? { height: '0px', paddingBottom: '0px' } : { height: `${row.offsetHeight}px`, paddingBottom: getComputedStyle(row).paddingBottom })
  const below = { transform: 'translateY(100%)', opacity: 0 }
  let resize: Animation | null = null

  chat.renderModes = (modes) => {
    const leaving = new Map(badges().map((badge) => [modeOf(badge), { badge, left: badge.offsetLeft, top: badge.offsetTop }]))
    const from = size()
    render(modes)
    resize?.cancel()
    if (isStill() || !row.parentElement?.offsetHeight) return
    const to = size()
    const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
    let entered = 0
    for (const badge of badges()) {
      const old = leaving.get(modeOf(badge))
      leaving.delete(modeOf(badge))
      if (!old) badge.animate([below, {}], { ...timing, delay: entered++ * 40, fill: 'backwards' })
      else if (old.left !== badge.offsetLeft || old.top !== badge.offsetTop) {
        badge.animate([{ transform: `translate(${old.left - badge.offsetLeft}px, ${old.top - badge.offsetTop}px)` }, {}], timing)
      }
    }
    for (const { badge, left, top } of leaving.values()) {
      badge.inert = true
      Object.assign(badge.style, { position: 'absolute', left: `${left}px`, top: `${top}px` })
      row.append(badge)
      badge.animate([{}, below], { ...timing, fill: 'forwards' }).onfinish = () => badge.remove()
    }
    if (from.height === to.height) return
    row.hidden = false
    resize = row.animate([from, to], timing)
    // Safari moves the list's scroll when measuring
    if (chat.stick) chat.scrollToBottom()
    resize.onfinish = () => { row.hidden = !badges().length }
  }
}

function notices(events: HTMLElement, drops: HTMLElement, chat: Internals) {
  new MutationObserver((records) => {
    for (const node of records.flatMap((r) => [...r.removedNodes])) {
      // outside .chat-events, where the engine looks up its cards by class
      if (node instanceof HTMLElement && node.matches(CARDS) && !node.isConnected) leaveAsToast(node, events)
    }
  }).observe(events, { childList: true })

  // the engine empties the drops in the call that hides them
  const render = chat.renderDrops.bind(chat)
  chat.renderDrops = (card, fromCx) => {
    if (!card && !drops.hidden) leaveAsToast(drops, drops)
    render(card, fromCx)
  }
}

function leaveAsToast(card: HTMLElement, after: HTMLElement) {
  if (isStill() || !after.isConnected) return
  const ghost = card.cloneNode(true) as HTMLElement
  flatten(ghost)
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
