import { icon } from '../../../public/assets/js/util.js'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & { loadUsers: () => Promise<void> }

const TURN_MS = 600

export function refreshSpin(users: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const load = chat.loadUsers.bind(chat)
  let isRefresh = false
  users.addEventListener('click', (e) => {
    isRefresh = e.target instanceof Element && e.target.closest('[data-cu-refresh]') !== null
  }, true)
  chat.loadUsers = () => {
    const done = load()
    const icon = isRefresh ? users.querySelector('[data-cu-refresh] svg') : null
    isRefresh = false
    if (icon && !matchMedia('(prefers-reduced-motion: reduce)').matches) void spin(icon, done)
    return done
  }
}

async function spin(icon: Element, done: Promise<void>) {
  for (const a of icon.getAnimations()) a.cancel()
  const run = icon.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: TURN_MS, easing: 'ease-in-out', iterations: Infinity })
  await done.catch(() => {})
  run.effect?.updateTiming({ iterations: Math.floor(Number(run.currentTime ?? 0) / TURN_MS) + 1 })
}

export function closeOutside(box: HTMLElement, button: HTMLElement) {
  document.addEventListener('pointerdown', (e) => {
    if (box.hidden || !(e.target instanceof Element) || box.contains(e.target) || button.contains(e.target)) return
    if (!e.target.closest('.user-card, .chat-info')) box.hidden = true
  }, true)
}

// what bots fill in when they answer: $(user), ${sender}, [touser]
const VARIABLES = /\$\([^()]*\)|\$\{[^{}]*\}|\[(?:touser|user|sender|query|urlfetch|count|channel)\]/gi

export function cleanCommands(box: HTMLElement) {
  new MutationObserver(() => {
    for (const text of box.querySelectorAll<HTMLElement>('.bot-cmd > span')) {
      for (const node of text.childNodes) {
        if (node instanceof Text && node.data.search(VARIABLES) >= 0) node.data = node.data.replace(VARIABLES, '').replace(/ {2,}/g, ' ')
      }
      if (!text.textContent?.trim()) text.remove()
    }
    for (const name of box.querySelectorAll('.bot-cmd > code:not(:has(.t-copy))')) {
      name.insertAdjacentHTML('beforeend', `<i class="t-copy" aria-hidden="true">${icon('copy', 13)}${icon('check', 13)}</i>`)
    }
  }).observe(box, { childList: true, subtree: true })
}
