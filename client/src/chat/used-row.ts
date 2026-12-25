// the emotes you send the most, over the picker's tabs
import { emoteCatalog, ownEmoteGroups } from '../../../public/assets/js/chat/emotes.js'
import { playerPrefs } from '../engine'
import { subscribeLang, t, ui } from '../i18n'
import { isTv } from '../tv/remote'
import type { EngineChat } from './engine-chat'
import { SEND_KEY } from './send-emote'
import { countEmotes, usedEmotes } from './used-emotes'

type Emote = { name: string; url: string; id?: string; source?: string }
type Internals = EngineChat & {
  client: { me?: { emoteSets?: string[] }; o?: { channelId: string | null } } | null
  channel: string | null
  emoteScope: string | null
  renderPicker: () => void
  submit: () => void
  insertText: (text: string) => void
  showInfo: (el: HTMLElement) => void
}

const CELL_PX = 42
const GAP_PX = 2
const LONG_PRESS_MS = 500

export function usedRow(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const tabs = root.querySelector<HTMLElement>('.emote-tabs')!
  const search = root.querySelector<HTMLInputElement>('.emote-search')!
  const input = root.querySelector<HTMLInputElement>('.chat-input')!
  const row = document.createElement('div')
  row.className = 'emote-cells emote-used'
  row.setAttribute('role', 'group')
  row.hidden = true
  tabs.before(row)
  const label = () => row.setAttribute('aria-label', t('rc_top_emotes'))
  label()

  let shown = ''
  subscribeLang(() => { label(); shown = '' })
  const draw = () => {
    const here = usable(chat)
    const list = usedEmotes().flatMap((name) => here.get(name) ?? [])
    row.hidden = !list.length || Boolean(search.value.trim())
    if (row.hidden) return
    const fits = Math.floor((row.clientWidth + GAP_PX) / (CELL_PX + GAP_PX))
    const cells = list.slice(0, Math.max(fits, 1))
    // the images would load again on every tab
    const key = cells.map((e) => `${e.name} ${e.url}`).join()
    if (key === shown) return
    shown = key
    row.replaceChildren(...cells.map(cell))
  }

  const { renderPicker, submit } = chat
  chat.renderPicker = () => { renderPicker.call(chat); draw() }
  chat.submit = () => {
    const words = input.value.split(/\s+/)
    submit.call(chat)
    // a message that could not be sent stays in the input
    if (input.value) return
    const here = usable(chat)
    countEmotes(new Set(words.filter((word) => here.has(word))))
  }
  pressable(row, chat)
}

/** the picker's emotes in this chat, by name and without the hidden ones */
function usable({ client, channel: login, emoteScope }: Internals) {
  const { channel, global } = emoteCatalog(emoteScope)
  const mine = ownEmoteGroups(client?.me?.emoteSets, client?.o?.channelId, login).flatMap((g) => g.emotes)
  const hidden = new Set((playerPrefs().prefs.hiddenEmotes ?? []) as string[])
  // the global list also has the Twitch emotes other people sent
  const open = (global as Emote[]).filter((e) => e.source !== 'twitch')
  const here = new Map<string, Emote>()
  for (const e of [...mine, ...channel, ...open] as Emote[]) {
    if (!here.has(e.name) && !hidden.has(e.name)) here.set(e.name, e)
  }
  return here
}

// same data as the engine's cells, for the emote's card
function cell({ name, url, id = '', source = '' }: Emote) {
  const button = document.createElement('button')
  button.type = 'button'
  button.title = isTv ? name : `${name} · ${ui('clickToSend', { k: SEND_KEY })}`
  Object.assign(button.dataset, { emote: name, emoteSrc: source, emoteId: id })
  const img = new Image()
  img.alt = name
  img.src = url
  button.append(img)
  return button
}

/** a click adds the emote, a right click or a long press opens its card */
function pressable(row: HTMLElement, chat: Internals) {
  let timer = 0
  let pressed: HTMLElement | null = null
  const cellOf = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-emote]') : null)
  row.addEventListener('pointerdown', (e) => {
    pressed = null
    clearTimeout(timer)
    const button = e.pointerType === 'mouse' ? null : cellOf(e)
    // Safari on iPhone has no contextmenu
    if (button) timer = window.setTimeout(() => { pressed = button; chat.showInfo(button) }, LONG_PRESS_MS)
  })
  for (const type of ['pointerup', 'pointercancel']) row.addEventListener(type, () => clearTimeout(timer))
  row.addEventListener('contextmenu', (e) => {
    const button = cellOf(e)
    if (!button) return
    e.preventDefault()
    clearTimeout(timer)
    if (button !== pressed) chat.showInfo(button)
    pressed = button
  })
  row.addEventListener('click', (e) => {
    const button = cellOf(e)
    if (button && button !== pressed) chat.insertText(button.dataset.emote!)
    pressed = null
  })
}
