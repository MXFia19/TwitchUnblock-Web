// the engine's chat (chat/view.js), minimally typed
import { getChannelPoints } from '../../../public/assets/js/api.js'
import { ChatView } from '../../../public/assets/js/chat/view.js'
import { applyStatic as rawApplyStatic } from '../../../public/assets/js/i18n.js'
import { connect } from '../../../public/assets/js/connect.js'
import { playerPrefs, subscribePrefs } from '../engine'
import { sideScroll } from '../lib/sideScroll'
import { followHidden } from '../lib/surface'
import { canInstall, openConnect } from '../connect'
import { navigate, PATHS } from '../router'
import { subscribeLang, ui } from '../i18n'
import { getSession, signIn, subscribeSession } from '../session'
import { connectMotion } from './chat-connect'
import { chatLoading } from './chat-loading'
import { chatMotion } from './chat-motion'

export type EngineChat = {
  openLive: (o: { channel: string; channelId: string | null }) => void
  openOffline: (channel: string, channelId?: string | null) => void
  /** replay: the messages follow `tick` */
  openVod: (o: { videoId: string; channelId: string; channelLogin: string; startAt: number }) => void
  tick: (seconds: number) => void
  close: () => void
  /** the stream ended: the extension stops asking about it */
  stopConnect: () => void
  /** reconnects to the same channel with the new account */
  sessionChanged: () => void
  applyPrefs: () => void
  /** what the extension adds */
  cx: { accountEvent: (e: unknown) => void; dropsStale: () => void } | null
}

type Hooks = {
  getDelay: () => number
  isPlaying: () => boolean
  onHide: () => void
  onOpenChannel: (login: string) => void
}

const Chat = ChatView as unknown as new (root: HTMLElement, o: Record<string, unknown>) => EngineChat
const applyStatic = rawApplyStatic as (root: ParentNode) => void

// one for the whole visit, like the player
let shared: { root: HTMLElement; chat: EngineChat; startLoading: () => void } | null = null
let active: Hooks | null = null

function createShared() {
  const root = document.createElement('div')
  root.className = 'min-h-0 flex-1'
  const { prefs, savePrefs } = playerPrefs()
  const chat = new Chat(root, {
    prefs,
    onPrefsChange: savePrefs,
    session: getSession,
    connect,
    channelPoints: getChannelPoints,
    onConnect: canInstall ? () => openConnect() : undefined,
    onLogin: signIn,
    onOpenClip: (slug: string) => { navigate(PATHS.clip(slug)) },
    getDelay: () => active?.getDelay() ?? 0,
    isPlaying: () => active?.isPlaying() ?? false,
    onHide: () => active?.onHide(),
    onOpenChannel: (login: string) => active?.onOpenChannel(login),
  })
  applyStatic(root)
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)
  for (const el of root.querySelectorAll<HTMLElement>('.bot-cmds')) followHidden(el, 'dropdown', 'top-right')
  followHidden(q('.user-card'), 'dropdown', 'bottom-center')
  slideActions(q('.user-card')!)
  followHidden(q('.chat-resume'), 'toast')
  shortLogin(chat, q('.chat-login')!)
  chatMotion(root, chat)
  connectMotion(chat, q('.cx-rewards')!, q('.chat-events')!, q('.chat-drops')!)
  subscribePrefs((isMine) => { if (!isMine) chat.applyPrefs() })
  subscribeLang(() => { applyStatic(root); translateOpen(chat, q('.chat-status')) })
  return { root, chat, startLoading: chatLoading(root) }
}

/** the engine writes the card again for each person */
function slideActions(card: HTMLElement) {
  new MutationObserver(() => {
    const row = card.querySelector<HTMLElement>(':scope > .user-card-actions')
    if (row) sideScroll(row)
  }).observe(card, { childList: true })
}

/** the engine explains why to log in: the button only says to do it */
function shortLogin(chat: EngineChat, button: HTMLElement) {
  const view = chat as EngineChat & { refreshComposer: () => void }
  const refresh = view.refreshComposer.bind(view)
  view.refreshComposer = () => {
    refresh()
    button.textContent = ui('signIn')
  }
}

/** what the engine already wrote in the previous language. messages stay */
function translateOpen(chat: EngineChat, status: HTMLElement | null) {
  const view = chat as EngineChat & {
    setStatus: (state: string | undefined) => void
    refreshComposer: () => void
    renderModes: (modes: unknown) => void
    modes?: unknown
  }
  view.setStatus(status?.dataset.state)
  view.refreshComposer()
  if (view.modes) view.renderModes(view.modes)
  view.applyPrefs()
}

/** moves the chat into host and returns its cleanup */
export function mountChat(host: HTMLElement, hooks: Hooks): { chat: EngineChat; release: () => void } {
  shared ??= createShared()
  const { root, chat, startLoading } = shared
  active = hooks
  host.appendChild(root)
  startLoading()
  const release = () => {
    chat.close()
    if (active === hooks) { active = null; root.remove() }
  }
  return { chat, release }
}

/** reconnects the chat when the account changes. a new photo does not count */
export function followSession(chat: EngineChat) {
  const sessionKey = () => { const s = getSession(); return `${s.token}|${s.login}|${s.canChat}` }
  let lastKey = sessionKey()
  return subscribeSession(() => {
    const key = sessionKey()
    if (key === lastKey) return
    lastKey = key
    chat.sessionChanged()
  })
}

/** points, chests and drops of the channel on screen */
export const chatAccountEvent = (e: unknown) => shared?.chat.cx?.accountEvent(e)

export const chatDropsStale = () => shared?.chat.cx?.dropsStale()

export const applyChatPrefs = () => shared?.chat.applyPrefs()
