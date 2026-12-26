// Kick's chat, drawn by the engine's
import { fromVodComment, readableColor, tokenizeSegment } from '../../../public/assets/js/chat/message.js'
import { toast } from '../../../public/assets/js/util.js'
import { t, ui } from '../i18n'
import type { KickChannel } from '../kick'
import { canConnectKick, connectKick, getKickSession, sendToKick, subscribeKick } from '../kick-session'
import type { EngineChat } from './engine-chat'

// Kick renews its answer every 10 s: half of that, not to miss one
const EVERY_MS = 5_000
// under 10 s, so what waits never piles up
const SPREAD_MS = 8_000
const TIMEOUT_MS = 10_000
const STEP_MS = 250
const MAX_IDS = 200

type RawBadge = { type: string; text: string; count?: number }
type RawMessage = {
  id: string; content: string; type: string; metadata: string | null; created_at: string
  sender: { username: string; identity: { color: string; badges?: RawBadge[]; badges_v2?: { name: string; image_url: string; selected?: boolean }[] | null } }
}

type Badge = { id: string; url: string; title: string; set: string }
type Token = { kind: string; value?: string; emote?: { name: string; url: string; source: string; id: string } }
type Message = { id: string; tokens: Token[]; timestamp: number } & Record<string, unknown>

type Client = { o: { channelId: string }; isKick: true; tick: () => void; stop: () => void; send: (text: string) => boolean }
type View = EngineChat & {
  root: HTMLElement
  mode: string | null
  channel: string | null
  client: Client | null
  el: Record<'composer' | 'card' | 'banned' | 'inputRow' | 'login', HTMLElement> & { input: HTMLInputElement; send: HTMLButtonElement }
  suggestions: { kind: string }[]
  updateSuggestions: () => void
  renderSuggestions: () => void
  setStatus: (state: string) => void
  onEvent: (type: string, payload: unknown) => void
  showCard: (...args: unknown[]) => Promise<void>
}

const EMOTE = /\[emote:(\d+):([^\]]*)\]/

// split leaves the id and the name of each emote between the texts
function tokensOf(content: string): Token[] {
  const parts = content.split(EMOTE)
  return parts.flatMap((part, i): Token[] => {
    if (i % 3 === 0) return tokenizeSegment(part, undefined, null, 'kick') as Token[]
    if (i % 3 === 2) return []
    return [{ kind: 'emote', emote: { id: part, name: parts[i + 1] || part, url: `https://files.kick.com/emotes/${part}/fullsize`, source: 'kick' } }]
  })
}

function badgesOf({ badges, badges_v2 }: RawMessage['sender']['identity'], own: KickChannel['badges']): Badge[] {
  const months = badges?.find((b) => b.type === 'subscriber')?.count
  const sub = months === undefined ? undefined : own.find((b) => b.months <= months)
  return [
    ...(sub ? [{ id: 'Subscriber/1', url: sub.url, title: 'Subscriber', set: 'Subscriber' }] : []),
    ...(badges_v2 ?? []).filter((b) => b.selected !== false && b.image_url).map((b) => ({ id: `${b.name}/1`, url: b.image_url, title: b.name, set: b.name })),
  ]
}

function replyOf(m: RawMessage) {
  if (m.type !== 'reply' || !m.metadata) return {}
  try {
    const { original_sender: who, original_message: what } = JSON.parse(m.metadata) as { original_sender?: { username: string }; original_message?: { id: string; content: string } }
    const body = what?.content.replaceAll(new RegExp(EMOTE, 'g'), '$2')
    return { replyTo: who?.username ?? null, replyBody: body ?? null, replyParentId: what?.id ?? null, replyThreadId: what?.id ?? null }
  } catch { return {} }
}

function messageOf(m: RawMessage, badges: KickChannel['badges']): Message {
  const login = m.sender.username.toLowerCase()
  // gives it every field, and a color to whoever has none
  const blank = fromVodComment({ id: m.id, commenter: { login, displayName: m.sender.username }, createdAt: m.created_at } as never, undefined) as unknown as Message & { color: string }
  return {
    ...blank,
    color: readableColor(m.sender.identity.color) ?? blank.color,
    offset: null,
    isHistorical: false,
    badgeList: badgesOf(m.sender.identity, badges),
    tokens: tokensOf(m.content),
    ...replyOf(m),
  }
}

async function readMessages(id: number) {
  const res = await fetch(`https://kick.com/api/v2/channels/${id}/messages`, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: 'omit', cache: 'no-store' })
  if (!res.ok) throw new Error(`kick chat: ${res.status}`)
  const { data } = (await res.json()) as { data?: { messages?: RawMessage[] } }
  return (data?.messages ?? []).filter((m) => m.content && m.sender?.username).reverse()
}

export function openKickChat(chat: EngineChat, { id, userId, login, badges }: KickChannel) {
  const view = chat as View
  view.close()
  view.mode = 'vod'
  view.channel = login
  view.root.classList.add('is-kick')
  adapt(view)

  const seen = new Set<string>()
  let waiting: { at: number; message: Message }[] = []
  let isStopped = false
  let isAsking = false
  let hasRead = false

  const read = async () => {
    if (document.hidden || isAsking) return
    isAsking = true
    const raw = await readMessages(id).catch(() => null)
    isAsking = false
    if (isStopped) return
    view.setStatus(raw ? 'connected' : 'disconnected')
    if (!raw) return
    const isFirst = !hasRead
    hasRead = true
    const fresh = raw.filter((m) => !seen.has(m.id)).map((m) => messageOf(m, badges))
    for (const m of fresh) seen.add(m.id)
    for (const old of seen) { if (seen.size <= MAX_IDS) break; seen.delete(old) }
    if (!fresh.length) return
    if (isFirst) return view.onEvent('batch', fresh)
    // they come together, but were not written together
    const start = fresh[0].timestamp
    const pace = Math.min(1, SPREAD_MS / Math.max(1, fresh.at(-1)!.timestamp - start))
    const from = Math.max(Date.now(), waiting.at(-1)?.at ?? 0)
    waiting.push(...fresh.map((message) => ({ at: from + (message.timestamp - start) * pace, message })))
  }
  const release = () => {
    const now = Date.now()
    const due = waiting.filter((w) => w.at <= now)
    if (!due.length) return
    waiting = waiting.filter((w) => w.at > now)
    view.onEvent('batch', due.map((w) => w.message))
  }
  const send = async (text: string) => {
    const name = getKickSession()!.name
    try {
      const sent = await sendToKick(userId, text)
      if (isStopped || seen.has(sent)) return
      seen.add(sent)
      const raw = { id: sent, content: text, type: 'message', metadata: null, created_at: new Date().toISOString(), sender: { username: name, identity: { color: '' } } }
      view.onEvent('batch', [{ ...messageOf(raw, badges), isSelf: true }])
    } catch {
      toast(ui('notSent'))
      if (!isStopped && !view.el.input.value) view.el.input.value = text
    }
  }
  const onVisible = () => void read()
  const timers = [window.setInterval(read, EVERY_MS), window.setInterval(release, STEP_MS)]
  document.addEventListener('visibilitychange', onVisible)
  view.client = {
    o: { channelId: 'kick' },
    isKick: true,
    tick: () => {},
    send: (text) => {
      void send(text)
      return true
    },
    stop: () => {
      isStopped = true
      view.root.classList.remove('is-kick')
      // what comes next shows its own
      view.el.composer.hidden = true
      for (const timer of timers) clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    },
  }
  view.refreshComposer()
  void read()
}

const patched = new WeakSet<View>()

function adapt(view: View) {
  if (patched.has(view)) return
  patched.add(view)
  cardWithoutTwitch(view)
  const refresh = view.refreshComposer.bind(view)
  view.refreshComposer = () => {
    refresh()
    if (view.client?.isKick) showComposer(view)
  }
  subscribeKick(() => { if (view.client?.isKick) view.refreshComposer() })
  // the engine's listener opens Twitch's
  view.el.login.addEventListener('click', (e) => {
    if (!view.client?.isKick) return
    e.stopImmediatePropagation()
    void connectKick()
  }, true)
  const suggest = view.updateSuggestions.bind(view)
  view.updateSuggestions = () => {
    suggest()
    if (!view.client?.isKick) return
    view.suggestions = view.suggestions.filter((s) => s.kind === 'user')
    view.renderSuggestions()
  }
}

function showComposer({ el }: View) {
  const isIn = Boolean(getKickSession())
  el.composer.hidden = !canConnectKick
  el.banned.hidden = true
  el.inputRow.hidden = !isIn
  el.login.hidden = isIn
  el.login.textContent = ui('connectKick')
  el.input.placeholder = t('chat_send_ph')
  el.input.disabled = el.send.disabled = false
}

// what its card offers is for people on Twitch
function cardWithoutTwitch(view: View) {
  const show = view.showCard.bind(view)
  view.showCard = (...args) => {
    const shown = show(...args)
    if (view.client?.isKick) for (const el of view.el.card.querySelectorAll('.avatar, .user-card-actions, .user-card-mod')) el.remove()
    return shown
  }
}
