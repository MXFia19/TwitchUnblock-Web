// problems and ideas sent to the author. the worker answers with a token, and with it this browser
// follows the conversation: replies, status, screenshots
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { errorCount, errorLines } from '../../public/assets/js/errlog.js'
import { isDetailed, journalForReport, scrub, traceCount } from '../../public/assets/js/journal.js'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { toast } from './engine'
import { lang, t, ui } from './i18n'
import { watching } from './journal'
import { forget, read, write } from './lib/storage'
import { shrinkImage } from './lib/shrinkImage'
import { noteHealth, playerReport } from './player/engine-player'
import { getSession, subscribeSession } from './session'

export const KINDS = ['bug', 'idea', 'other'] as const
export type Kind = (typeof KINDS)[number]
export const MAX_PHOTOS = 3
export const MAX_LENGTH = 2000
const MIN_LENGTH = 5
export const isTooShort = (message: string) => message.trim().length < MIN_LENGTH
const MAX_ERRORS = 20
const MAX_JOURNAL = 400

/** f: who wrote it, a for the author. s: a change of status, without text. ph: its screenshots */
export type Message = { f: 'u' | 'a'; m?: string; s?: string; at: number; ph?: number[] }

/** what the worker says about a conversation */
type Remote = { id: string; status?: string; updatedAt?: number; lastFrom?: 'u' | 'a'; thread?: Message[]; closed?: boolean; full?: boolean; gone?: boolean }

/** saved with the same key and fields as the previous interface */
export type Report = Omit<Remote, 'gone'> & { token: string; at: number; kind: Kind; text: string; seen?: number; /** the Twitch account it is signed with */ user?: string }

// ── saved ──

const REPORTS_KEY = 'tu_my_feedback'
const RECOVERED_KEY = 'tu_fb_mine_at'
const NAME_KEY = 'tu_fb_name'
const SIGN_KEY = 'tu_fb_sign'
const MAX_SAVED = 50

const savedReports = () => read<Report[]>(REPORTS_KEY, []).filter((r) => r?.id && r.token)

export const isUnread = (r: Report) => r.lastFrom === 'a' && (r.updatedAt ?? 0) > (r.seen ?? 0)
/** finished, and the author spoke last: nothing else to wait for */
const isOver = (r: Report) => (r.status === 'done' || r.status === 'refused') && r.lastFrom === 'a'
const now = (r: Report | Remote) => Math.max(Date.now(), r.updatedAt ?? 0)

// ── what the window shows ──

export type View = { name: 'form' | 'mine' | 'log' } | { name: 'thread'; id: string }
type Text = { message: string; photos: string[] }
type Draft = Text & { kind: Kind; contact: string; name: string; isSigned: boolean }
/** read when the form opens, so what it lists is what leaves */
type Attached = { info: Record<string, unknown>; errors: string[]; journal: string[]; journalCount: number }

type Feedback = {
  isOpen: boolean
  /** goes up every time it opens */
  opened: number
  view: View
  /** survives closing the window */
  draft: Draft
  reply: Text
  attached: Attached | null
  isBusy: boolean
  /** an error, next to the button */
  note: string
  /** sent with too little text. shown under the field */
  isShort: boolean
  reports: Report[]
}

const NO_TEXT: Text = { message: '', photos: [] }

/** the previous page saved it without quotes */
function savedName() {
  try {
    const raw = localStorage.getItem(NAME_KEY) ?? ''
    return raw.startsWith('"') ? String(JSON.parse(raw)) : raw
  } catch { return '' }
}

let current: Feedback = {
  isOpen: false, opened: 0, view: { name: 'form' }, attached: null, isBusy: false, note: '', isShort: false, reply: NO_TEXT, reports: savedReports(),
  draft: { ...NO_TEXT, kind: 'bug', contact: '', name: savedName(), isSigned: read(SIGN_KEY, 1) === 1 },
}
const listeners = new Set<() => void>()
function set(next: Partial<Feedback>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useFeedback = () => useSyncExternalStore(subscribe, () => current)
export const useUnread = () => useSyncExternalStore(subscribe, () => current.reports.filter(isUnread).length)

function saveReports(reports: Report[]) {
  write(REPORTS_KEY, reports.slice(0, MAX_SAVED))
  set({ reports: savedReports() })
}
const patch = (id: string, next: Partial<Report>) => saveReports(savedReports().map((r) => (r.id === id ? { ...r, ...next } : r)))

function attach(): Attached {
  const { userAgent, platform, userAgentData: hints } = navigator as Navigator & { userAgentData?: { platform: string; brands: { brand: string; version: string }[] } }
  const brands = hints?.brands.filter((b) => !/not.?a.?brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`).join(', ')
  const info = {
    browser: brands || userAgent.slice(0, 160),
    os: hints?.platform || platform,
    lang: lang(),
    page: location.pathname + location.search,
    screen: `${screen.width}×${screen.height}`,
    watching: watching(),
    player: playerReport(),
    account: getSession().status === 'in',
  }
  return { info, errors: errorLines(MAX_ERRORS).map(scrub), journal: journalForReport(MAX_JOURNAL), journalCount: isDetailed() ? Math.min(MAX_JOURNAL, traceCount() + errorCount()) : 0 }
}

/** the attached details, in one line */
export const describe = ({ info: i, errors, journalCount }: Attached) => [
  i.browser, i.os, `v${SITE_VERSION}`, i.page, i.watching, i.player,
  errors.length > 0 && t('fb_errors_attached', { n: errors.length }),
  journalCount > 0 && t('fb_journal_attached', { n: journalCount }),
].filter(Boolean).join(' · ')

/** without a kind, new replies come first */
export function openFeedback(kind?: Kind) {
  // a stutter raises no error: how playback is going has to be in the log
  noteHealth()
  set({ isOpen: true, opened: current.opened + 1 })
  if (kind) setDraft({ kind })
  show({ name: !kind && current.reports.some(isUnread) ? 'mine' : 'form' })
}
export const closeFeedback = () => set({ isOpen: false })

export function show(view: View) {
  set({ view, note: '', isShort: false })
  if (view.name === 'form') set({ attached: attach() })
  if (view.name === 'mine') void recover().then(() => refresh())
  if (view.name === 'thread') {
    set({ reply: NO_TEXT })
    const report = current.reports.find((r) => r.id === view.id)
    if (report) patch(view.id, { seen: now(report) })
  }
}

export function setDraft(next: Partial<Draft>) {
  if (next.name !== undefined) write(NAME_KEY, next.name)
  if (next.isSigned !== undefined) write(SIGN_KEY, Number(next.isSigned))
  set({ draft: { ...current.draft, ...next }, note: '', isShort: false })
}
export const setReply = (next: Partial<Text>) => set({ reply: { ...current.reply, ...next }, note: '' })

/** picked or pasted. the limit is checked after shrinking: two can arrive at once */
export async function addPhotos(where: 'draft' | 'reply', files: File[]) {
  const change = where === 'draft' ? setDraft : setReply
  let note = ''
  for (const file of files.filter((f) => f.type.startsWith('image/'))) {
    const photo = await shrinkImage(file).catch(() => null)
    const { photos } = current[where]
    if (!photo) note = ui('photoUnreadable')
    else if (photos.length >= MAX_PHOTOS) note = t('fb_photos_max')
    else change({ photos: [...photos, photo] })
  }
  if (note) set({ note })
}

// ── sending ──

type SendError = { status?: number; photosDropped?: number; closed?: boolean; full?: boolean }

/** next to the button, or in a toast when the window is closed */
const fail = (text: string) => (current.isOpen ? set({ note: text }) : toast(text, 'error'))

export async function send() {
  const { draft, attached } = current
  const message = draft.message.trim()
  if (current.isBusy || !attached) return
  if (isTooShort(message)) return set({ note: '', isShort: true })
  const { status, login, userId } = getSession()
  const name = draft.name.trim().replace(/\s+/g, ' ')
  const signature = status === 'in' && login
    ? draft.isSigned && { name: login, nameSource: 'twitch' }
    : name && { name, nameSource: 'pseudo' }
  const user = signature && signature.nameSource === 'twitch' ? userId ?? undefined : undefined
  set({ isBusy: true, note: '' })
  try {
    const sent = (await api.sendFeedback({
      kind: draft.kind, message, contact: draft.contact.trim(), ...(signature || {}),
      platform: 'web', version: SITE_VERSION, info: attached.info, photos: draft.photos, errors: attached.errors,
      ...(attached.journal.length ? { journal: attached.journal } : {}),
    })) as { id?: string; token?: string; photosDropped?: number }
    // signed out meanwhile: it waits in the account
    if (sent.id && sent.token && (!user || getSession().userId === user)) {
      const at = Date.now()
      saveReports([{ id: sent.id, token: sent.token, at, kind: draft.kind, text: message.slice(0, 200), status: 'new', updatedAt: at, lastFrom: 'u', seen: at, user }, ...savedReports()])
    }
    set({ isOpen: false, draft: { ...current.draft, ...NO_TEXT } })
    if (sent.photosDropped) toast(t('fb_sent_no_photos'), 'error')
    else toast(t(sent.token ? 'fb_thanks_follow' : 'fb_thanks'), 'success')
  } catch (e) {
    fail(t((e as SendError).status === 429 ? 'fb_too_many' : 'fb_failed'))
  } finally {
    set({ isBusy: false })
  }
}

export async function sendReply({ id, token }: Report) {
  const { message, photos } = current.reply
  if (current.isBusy || (!message.trim() && !photos.length)) return
  set({ isBusy: true, note: '' })
  try {
    // the author may have asked for the detailed log
    const journal = journalForReport(MAX_JOURNAL)
    const sent = (await api.replyFeedback({ id, token, message: message.trim(), photos, ...(journal.length ? { journal } : {}) })) as { item?: Remote; photosDropped?: number }
    set({ reply: NO_TEXT })
    if (sent.item) keep(sent.item)
    if (sent.photosDropped) fail(t('fb_sent_no_photos'))
  } catch (e) {
    const { status, photosDropped, closed, full } = e as SendError
    // locked meanwhile: the window explains it in place of the field
    if (closed || full) return patch(id, { closed, full })
    fail(t(photosDropped ? 'fb_photos_paused' : status === 429 ? 'fb_too_many' : 'fb_reply_failed'))
  } finally {
    set({ isBusy: false })
  }
}

// ── replies ──

const isReading = (id: string) => current.isOpen && current.view.name === 'thread' && current.view.id === id

const update = (r: Report, { status, updatedAt, lastFrom, thread, closed, full }: Remote): Report =>
  ({ ...r, status, updatedAt, lastFrom, thread, closed: Boolean(closed), full: Boolean(full) })

function keep(item: Remote) {
  saveReports(savedReports().map((r) => (r.id === item.id ? { ...update(r, item), ...(isReading(r.id) && { seen: now(item) }) } : r)))
}

const ask = async (reports: Report[]) =>
  ((await api.feedbackThreads(reports.map(({ id, token }) => ({ id, token })))) as { items?: Remote[] }).items ?? []

/** every conversation still open. a deleted one leaves the list */
async function refresh() {
  const followed = savedReports().filter((r) => !isOver(r))
  if (!followed.length) return
  const items = await ask(followed).catch(() => [])
  const byId = new Map(items.map((i) => [i.id, i]))
  // read again: one may have been sent meanwhile
  const before = new Map(savedReports().map((r) => [r.id, r.updatedAt ?? 0]))
  const next = savedReports().filter((r) => !byId.get(r.id)?.gone).map((r) => {
    const item = byId.get(r.id)
    return item ? update(r, item) : r
  })
  saveReports(next)
  if (current.isOpen && current.view.name !== 'form') return
  const news = next.find((r) => isUnread(r) && (r.updatedAt ?? 0) > (before.get(r.id) ?? 0))
  if (news) toast(t(news.thread?.at(-1)?.m ? 'fb_notif_reply' : 'fb_notif_status'))
}

/** the one on screen */
export async function refreshThread(id: string) {
  const report = savedReports().find((r) => r.id === id)
  if (!report) return
  const [item] = await ask([report]).catch(() => [])
  if (!item) return
  if (!item.gone) return keep(item)
  saveReports(savedReports().filter((r) => r.id !== id))
  if (!isReading(id)) return
  show({ name: 'mine' })
  set({ note: t('fb_gone') })
}

const RECOVER_EVERY_MS = 10 * 60_000

/** the ones signed with this Twitch account on other devices */
async function recover() {
  const { status, userId } = getSession()
  const last = read<{ user?: string; at?: number }>(RECOVERED_KEY, {})
  if (status !== 'in' || !userId || (last.user === userId && Date.now() - (last.at ?? 0) < RECOVER_EVERY_MS)) return
  write(RECOVERED_KEY, { user: userId, at: Date.now() })
  const found = (await api.feedbackMine().catch(() => null)) as { items?: (Remote & { token: string; at?: number; kind?: Kind })[] } | null
  if (!found?.items || getSession().userId !== userId) return
  const known = new Set(savedReports().map((r) => r.id))
  const added = found.items.filter((i) => i.id && i.token && !known.has(i.id)).map((i): Report => {
    const at = i.at || i.updatedAt || Date.now()
    const text = i.thread?.find((m) => m.f !== 'a' && m.m)?.m ?? ''
    // read already: no badge for every old one
    return { ...update({ id: i.id, token: i.token, at, kind: i.kind ?? 'other', text: text.slice(0, 200) }, i), seen: now(i), user: userId }
  })
  if (added.length) saveReports([...savedReports(), ...added].toSorted((a, b) => b.at - a.at))
}

/** on a shared computer, signed reports leave with their account. recover() brings them back */
function dropOtherAccounts() {
  const { status, userId } = getSession()
  if (status !== 'in' && status !== 'out') return
  const mine = savedReports().filter((r) => !r.user || (status === 'in' && r.user === userId))
  if (mine.length === savedReports().length) return
  forget(RECOVERED_KEY)
  saveReports(mine)
  if (current.view.name === 'thread') show({ name: 'mine' })
}

const FIRST_REFRESH_MS = 4000
const REFRESH_EVERY_MS = 3 * 60_000

export function startFeedback() {
  dropOtherAccounts()
  setTimeout(() => void refresh(), FIRST_REFRESH_MS)
  setInterval(() => { if (!document.hidden) void refresh() }, REFRESH_EVERY_MS)
  subscribeSession(() => { dropOtherAccounts(); void recover() })
}
