import { playerPrefs, subscribePrefs } from '../engine'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & { stick: boolean; scrollToBottom: () => void }

// a longer run says its name again, or it scrolls out of sight
const MAX_RUN = 10
const PLAIN = '.msg[data-user]:not([data-user=""], .hl, .hl-msg, .me, .first, .streak, .msg-announce)'

const isPlain = (el: Element | null): el is HTMLElement => el instanceof HTMLElement && el.matches(PLAIN)

function isAgain(row: HTMLElement) {
  let above = row.previousElementSibling
  if (!isPlain(row) || !isPlain(above) || above.dataset.user !== row.dataset.user) return false
  // replies and /me need their name to make sense
  if (row.querySelector(':scope > .msg-reply') || !row.querySelector(':scope > .msg-colon')) return false
  let run = 1
  while (above?.classList.contains('is-again')) {
    run++
    above = above.previousElementSibling
  }
  return run < MAX_RUN
}

/** several messages in a row from the same person show their name once */
export function groupMessages(root: HTMLElement, list: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const paint = () => {
    const isOn = playerPrefs().prefs.groupMessages !== false
    if (root.classList.contains('is-grouped') === isOn) return
    root.classList.toggle('is-grouped', isOn)
    if (chat.stick) chat.scrollToBottom()
  }
  paint()
  subscribePrefs(paint)

  new MutationObserver((records) => {
    const added = new Set<Node>()
    const rows = new Set<Node>()
    for (const { addedNodes, nextSibling } of records) {
      for (const node of addedNodes) { added.add(node); rows.add(node) }
      // what was above it changed
      if (nextSibling) rows.add(nextSibling)
    }
    let hasMoved = false
    for (const row of rows) {
      if (!(row instanceof HTMLElement) || row.parentElement !== list) continue
      const isNow = isAgain(row)
      if (row.classList.contains('is-again') === isNow) continue
      row.classList.toggle('is-again', isNow)
      hasMoved ||= !added.has(row)
    }
    // the engine scrolled down before the name came back
    if (hasMoved && chat.stick) chat.scrollToBottom()
  }).observe(list, { childList: true })
}
