// El chat del motor (public/assets/js/chat/view.js) con tipos mínimos.
import { ChatView } from '../../../public/assets/js/chat/view.js'
import { applyStatic as rawApplyStatic } from '../../../public/assets/js/i18n.js'
import { playerPrefs } from '../engine'
import { followHidden } from '../lib/surface'
import { subscribeLang } from '../i18n'
import { getSession, signIn } from '../session'
import { chatMotion } from './chat-motion'

export type EngineChat = {
  openLive: (o: { channel: string; channelId: string | null }) => void
  openOffline: (channel: string, channelId?: string | null) => void
  close: () => void
  /** Reconecta con la cuenta nueva (o sin cuenta) en el mismo canal. */
  sessionChanged: () => void
  applyPrefs: () => void
}

type Hooks = {
  getDelay: () => number
  isPlaying: () => boolean
  onHide: () => void
  onOpenChannel: (login: string) => void
}

const Chat = ChatView as unknown as new (root: HTMLElement, o: Record<string, unknown>) => EngineChat
const applyStatic = rawApplyStatic as (root: ParentNode) => void

// Uno solo para toda la visita, por lo mismo que el Player (engine-player.ts).
let shared: { root: HTMLElement; chat: EngineChat } | null = null
let active: Hooks | null = null

function createShared() {
  const root = document.createElement('div')
  root.className = 'min-h-0 flex-1'
  const { prefs, savePrefs } = playerPrefs()
  const chat = new Chat(root, {
    prefs,
    onPrefsChange: savePrefs,
    session: getSession,
    onLogin: signIn,
    onOpenClip: () => {},
    getDelay: () => active?.getDelay() ?? 0,
    isPlaying: () => active?.isPlaying() ?? false,
    onHide: () => active?.onHide(),
    onOpenChannel: (login: string) => active?.onOpenChannel(login),
  })
  applyStatic(root)
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)
  for (const el of root.querySelectorAll<HTMLElement>('.bot-cmds')) followHidden(el, 'dropdown', 'top-right')
  followHidden(q('.user-card'), 'modal')
  followHidden(q('.chat-resume'), 'toast')
  chatMotion(root, chat)
  subscribeLang(() => { applyStatic(root); translateOpen(chat, q('.chat-status')) })
  return { root, chat }
}

/** Lo que el motor ya escribió en el idioma anterior. Los mensajes se quedan. */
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

/** Pone el chat en `host` y lo entrega con su limpieza. */
export function mountChat(host: HTMLElement, hooks: Hooks): { chat: EngineChat; release: () => void } {
  shared ??= createShared()
  const { root, chat } = shared
  active = hooks
  host.appendChild(root)
  const release = () => {
    chat.close()
    if (active === hooks) { active = null; root.remove() }
  }
  return { chat, release }
}

/** Aplica al chat abierto los ajustes que se acaban de cambiar. */
export const applyChatPrefs = () => shared?.chat.applyPrefs()
