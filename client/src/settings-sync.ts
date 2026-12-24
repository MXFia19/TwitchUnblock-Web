// the chat settings, the vod speed and the pinned and hidden channels follow the twitch account, here
// and in the iphone app. the worker keeps three sections, each with the date of its last change: the
// newest settings win, and the lists of both sides are merged
import * as api from '../../public/assets/js/api.js'
import { CHAT_ALT_COLORS, FAVORITE_EMOTES_MAX, HIDDEN_EMOTES_MAX, validEmoteCode } from '../../public/assets/js/chat/view.js'
import { validSpeed } from '../../public/assets/js/player.js'
import { DEFAULT_PREFS } from '../../public/assets/js/store.js'
import { applyChatPrefs } from './chat/engine-chat'
import { playerPrefs, storedToken, subscribePrefs } from './engine'
import { mergeHidden, mergePins, type Stamps } from './lib/mergeLists'
import { isPulled, notePulled } from './lib/pulled'
import { read, write } from './lib/storage'
import { MAX_CATEGORIES, MAX_CHANNELS, MAX_PINNED, type HiddenCategory, type HiddenChannel } from './lists'
import { getSession, subscribeSession } from './session'

type Settings = Record<string, unknown>

const DEFAULTS = DEFAULT_PREFS as Settings
/** after the last change, so several go together */
const SEND_AFTER_MS = 4000

// ── what is shared. undefined: a value this site does not know ──

export const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined)

/** `clean` returns null for what it rejects */
export const list = (max: number, clean: (s: string) => string | null, keep: 'first' | 'last' = 'first') => (v: unknown) => {
  if (!Array.isArray(v)) return undefined
  const all = [...new Set(v.flatMap((x) => (typeof x === 'string' ? clean(x) ?? [] : [])))]
  return keep === 'first' ? all.slice(0, max) : all.slice(-max)
}

const word = (s: string) => s.trim().toLowerCase().slice(0, 100) || null
export const login = (s: string) => (/^\w{1,25}$/.test(s) ? s.toLowerCase() : null)
const emote = (s: string) => (validEmoteCode(s) ? s : null)
const tag = (s: string) => {
  const name = s.trim().replace(/^#+/, '').toLowerCase()
  return /^[\p{L}\p{N}]{1,25}$/u.test(name) ? name : null
}

/** the order matters: the fingerprint is taken from it, and the saved ones already use it */
export const SHARED: Record<string, (v: unknown) => unknown> = {
  topLang: (v) => (v === null || (typeof v === 'string' && /^[a-z]{2}(_[a-z]{2})?$/.test(v)) ? v : undefined),
  showRecent: bool,
  timestamps: bool,
  timeFormat: (v) => (['auto', '12', '24'].includes(v as string) ? v : undefined),
  keepDeleted: bool,
  loadHistory: bool,
  hideBots: bool,
  hideCommands: bool,
  mutedWords: list(50, word),
  blockedUsers: list(500, login),
  highlightWords: list(30, word),
  vodSpeed: (v) => (typeof v === 'number' ? validSpeed(v) : undefined),
  hiddenEmotes: list(HIDDEN_EMOTES_MAX, emote, 'last'),
  favoriteEmotes: list(FAVORITE_EMOTES_MAX, emote, 'last'),
  hideGiftSubs: bool,
  hiddenTags: list(100, tag),
  chatAltBg: (v) => (v === null || v === '' ? null : CHAT_ALT_COLORS.includes(v as string) ? v : undefined),
  hideWatchStreaks: bool,
  plainHighlights: bool,
}
const KEYS = Object.keys(SHARED)
const LISTS = ['mutedWords', 'highlightWords', 'blockedUsers', 'hiddenEmotes', 'favoriteEmotes', 'hiddenTags']
/** the ones that joined later, at the end of the list */
const ADDED_LATER = ['hiddenEmotes', 'favoriteEmotes', 'hideGiftSubs', 'hiddenTags', 'chatAltBg', 'hideWatchStreaks', 'plainHighlights']

const shared = (from: Settings = playerPrefs().prefs): Settings =>
  Object.fromEntries(KEYS.map((k) => [k, from[k] ?? DEFAULTS[k] ?? null]))

/** fnv-1a, as the previous interface: another one would read as a change on every browser */
function sumOf(value: unknown) {
  const text = JSON.stringify(value) ?? ''
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return `${(h >>> 0).toString(36)}.${text.length}`
}

// ── sections ──

export const pins = list(MAX_PINNED, login)

type Hidden = { channels: HiddenChannel[]; categories: HiddenCategory[] }

const name = (v: unknown, or: string) => (typeof v === 'string' ? v.trim().slice(0, 100) : '') || or
const entries = <T>(v: unknown, clean: (x: Record<string, unknown>) => T | null) =>
  (Array.isArray(v) ? v : []).flatMap((x) => (x && Number.isFinite(x.at) ? clean(x) ?? [] : []))

export function hidden(v: unknown): Hidden {
  const { channels, categories } = (v ?? {}) as Record<string, unknown>
  return {
    channels: entries(channels, (x) => {
      const id = login(String(x.login))
      return id ? { login: id, name: name(x.name, id), at: x.at as number } : null
    }),
    categories: entries(categories, (x) => {
      const id = String(x.id)
      const box = String(x.box ?? '')
      return /^\d+$/.test(id) ? { id, name: name(x.name, id), box: box.startsWith('https://') ? box : '', at: x.at as number } : null
    }),
  }
}

type Section = {
  /** as the worker keeps it */
  from: (prefs: Settings) => unknown
  /** back to this browser's settings, only what it knows */
  toPrefs: (data: unknown) => Settings
  merge: (mine: unknown, theirs: unknown, base: unknown) => unknown
  /** what the next merge needs to remember */
  baseOf: (data: unknown) => unknown
}

const byLogin = (c: HiddenChannel) => c.login
const byId = (c: HiddenCategory) => c.id

const SECTIONS = {
  common: {
    from: shared,
    toPrefs: (data) => Object.fromEntries(KEYS.flatMap((k) => {
      const value = Object.hasOwn(data as Settings, k) ? SHARED[k]?.((data as Settings)[k]) : undefined
      return value === undefined ? [] : [[k, value]]
    })),
    merge: (_, theirs) => withMyLists(theirs as Settings),
    baseOf: () => null,
  },
  pinned: {
    from: (prefs) => prefs.pinned ?? [],
    toPrefs: (data) => ({ pinned: pins(data) ?? [] }),
    merge: (mine, theirs, base) => mergePins(mine as string[], pins(theirs) ?? [], base as string[] | null, MAX_PINNED),
    baseOf: (data) => pins(data) ?? [],
  },
  hidden: {
    from: (prefs) => ({ channels: prefs.hiddenChannels ?? [], categories: prefs.hiddenCategories ?? [] }),
    toPrefs: (data) => {
      const { channels, categories } = hidden(data)
      return { hiddenChannels: channels, hiddenCategories: categories }
    },
    merge: (mine, theirs, base) => {
      const [here, there] = [mine as Hidden, hidden(theirs)]
      const was = base as { c?: Stamps; g?: Stamps } | null
      return {
        channels: mergeHidden(here.channels, there.channels, was?.c ?? null, byLogin, MAX_CHANNELS),
        categories: mergeHidden(here.categories, there.categories, was?.g ?? null, byId, MAX_CATEGORIES),
      }
    },
    baseOf: (data) => {
      const { channels, categories } = hidden(data)
      return { c: channels.map((c) => [c.login, c.at]), g: categories.map((c) => [c.id, c.at]) }
    },
  },
} satisfies Record<string, Section>

type Name = keyof typeof SECTIONS
const NAMES = Object.keys(SECTIONS) as Name[]
const section = (n: Name): Section => SECTIONS[n]
const mineOf = (n: Name) => section(n).from(playerPrefs().prefs)

// ── what this browser remembers. the previous interface used the same keys ──

type SectionState = {
  /** last change here, in ms. 0: none yet for this account */
  at: number
  /** the server's date at the last exchange */
  server: number
  /** fingerprint at `at` */
  sum: string | null
  /** the server's list at the last exchange */
  base: unknown
}

type State = { /** the account the dates belong to */ owner: string | null; sections: Record<Name, SectionState> }

const STATE_KEY = 'tu_prefs_sync'
const stashKey = (userId: string) => `tu_prefs_acct_${userId}`

const perSection = <T>(make: (n: Name) => T) => Object.fromEntries(NAMES.map((n) => [n, make(n)])) as Record<Name, T>

type SavedState = { owner?: string; sec?: Partial<Record<Name, { at?: number; srv?: number; sum?: string; base?: unknown }>> }

function readState(): State {
  const { owner, sec } = read<SavedState>(STATE_KEY, {})
  const sections = perSection((n) => {
    const { at, srv, sum, base } = sec?.[n] ?? {}
    return { at: Number(at) || 0, server: Number(srv) || 0, sum: sum ?? null, base: base ?? null }
  })
  return { owner: owner ?? null, sections }
}

const writeState = ({ owner, sections }: State) =>
  write(STATE_KEY, { owner, sec: perSection((n) => ({ at: sections[n].at, srv: sections[n].server, sum: sections[n].sum, base: sections[n].base })) })

/** a setting that joined the list is not a change made here */
function onlyGrew(sum: string) {
  const settings = shared()
  for (const k of ADDED_LATER.toReversed()) {
    if (sumOf(settings[k]) !== sumOf(DEFAULTS[k] ?? null)) return false
    delete settings[k]
    if (sumOf(settings) === sum) return true
  }
  return false
}

/** dates what changed since the last fingerprint. the first one is only a starting point */
function noteChanges({ sections }: State) {
  for (const n of NAMES) {
    const s = sections[n]
    const sum = sumOf(mineOf(n))
    if (s.sum === sum) continue
    if (s.sum !== null && !(n === 'common' && onlyGrew(s.sum))) s.at = Math.max(Date.now(), s.server + 1)
    s.sum = sum
  }
}

/** another account signed in: each one keeps its own settings, or they would end up in the other */
function adopt(state: State, userId: string) {
  if (state.owner === userId) return
  if (state.owner) swapAccount(state.owner, userId)
  state.owner = userId
  state.sections = perSection((n) => ({ at: 0, server: 0, sum: sumOf(mineOf(n)), base: null }))
}

/** flat, as the previous interface kept them */
const LIST_KEYS = ['pinned', 'hiddenChannels', 'hiddenCategories']

function swapAccount(from: string, to: string) {
  const { prefs } = playerPrefs()
  write(stashKey(from), { ...shared(), ...Object.fromEntries(LIST_KEYS.map((k) => [k, prefs[k] ?? []])) })
  const saved = read<Settings>(stashKey(to), {})
  apply({ common: { ...shared(DEFAULTS), ...saved }, pinned: SECTIONS.pinned.from(saved), hidden: SECTIONS.hidden.from(saved) })
  try { localStorage.removeItem(stashKey(to)) } catch { /* no storage */ }
}

function apply(data: Partial<Record<Name, unknown>>) {
  const { prefs, savePrefs } = playerPrefs()
  for (const n of NAMES) if (n in data) Object.assign(prefs, section(n).toPrefs(data[n]))
  savePrefs()
  if ('common' in data) applyChatPrefs()
}

// ── exchange with the worker ──

type Copy = { at: number; data: unknown }
type Copies = Partial<Record<Name, Copy>>

function validCopy(answer: { sections?: Copies } | null, n: Name) {
  const copy = answer?.sections?.[n]
  return copy && copy.at > 0 && copy.data && typeof copy.data === 'object' && Array.isArray(copy.data) === (n === 'pinned') ? copy : null
}

/** first time on this account: what it has, plus the lists of this browser */
function withMyLists(theirs: Settings): Settings {
  const mine = shared()
  const both = (k: string) => [...(Array.isArray(theirs[k]) ? theirs[k] : []), ...(mine[k] as string[])]
  return { ...theirs, ...Object.fromEntries(LISTS.map((k) => [k, SHARED[k]?.(both(k))])) }
}

/** takes the server's copy when it wins. returns the date to send ours with, or null */
function settle(n: Name, s: SectionState, copy: Copy | null): number | null {
  const { from, merge, baseOf } = section(n)
  // the defaults are never sent. date 1: any change made elsewhere wins
  if (!copy) return s.at || (sumOf(mineOf(n)) === sumOf(from(DEFAULTS)) ? null : 1)
  const isFirst = s.at === 0
  const isMineNew = s.at > s.server
  const isTheirsNew = copy.at !== s.server
  if (!isFirst && !isTheirsNew) return isMineNew ? s.at : null
  const seen = { server: copy.at, base: baseOf(copy.data) }
  // sent while a tab was closing, without waiting for the answer
  if (!isFirst && copy.at === s.at) { Object.assign(s, seen); return null }
  if (n === 'common' && isMineNew && copy.at < s.at) return s.at

  const isMerged = isFirst || (isMineNew && n !== 'common')
  const next = isMerged ? merge(mineOf(n), copy.data, s.base) : copy.data
  apply({ [n]: next })
  const isSame = sumOf(next) === sumOf(copy.data)
  Object.assign(s, seen, { sum: sumOf(mineOf(n)), at: isSame ? copy.at : Math.max(Date.now(), copy.at + 1) })
  return isSame ? null : s.at
}

/** the worker takes 64 KB */
const MAX_SENT = 60_000

/** the oldest hidden ones stay only here when they do not fit */
function fit(copies: Copies): Copies {
  const { hidden: h } = copies
  if (!h || JSON.stringify(copies).length <= MAX_SENT) return copies
  const { channels, categories } = h.data as Hidden
  if (!channels.length && !categories.length) return copies
  const most = <T>(all: T[]) => all.slice(0, Math.floor(all.length * 0.9))
  return fit({ ...copies, hidden: { at: h.at, data: { channels: most(channels), categories: most(categories) } } })
}

/** true when the server had something newer */
async function send(userId: string, copies: Copies): Promise<boolean> {
  const before = readState().sections
  const answer = await api.prefsPush(userId, fit(copies))
  const state = readState()
  if (!answer || getSession().userId !== userId || state.owner !== userId) return false
  let isRefused = false
  for (const n of Object.keys(copies) as Name[]) {
    const copy = validCopy(answer, n)
    if (!copy || !answer.accepted?.includes(n)) { isRefused = true; continue }
    const s = state.sections[n]
    // changed again meanwhile: it goes in the next one
    if (s.at === before[n].at) s.at = copy.at
    Object.assign(s, { server: copy.at, base: section(n).baseOf(copy.data) })
  }
  writeState(state)
  return isRefused
}

type Options = { /** read even with nothing to send */ isPull?: boolean; isRetry?: boolean }

/** no token: signed out in another tab */
const isOn = () => Boolean(storedToken()) && playerPrefs().prefs.syncSettings !== false

const isWaiting = (s: SectionState) => s.at > s.server

async function exchange({ isPull = false, isRetry = false }: Options) {
  const { userId } = getSession()
  const note = () => {
    const state = readState()
    noteChanges(state)
    if (userId && isOn()) adopt(state, userId)
    writeState(state)
    return state
  }
  const { sections } = note()
  if (!userId || !isOn() || (!isPull && !NAMES.some((n) => isWaiting(sections[n])))) return
  // nothing is sent without reading first
  const answer = await api.prefsPull(userId)
  if (!answer || getSession().userId !== userId || !isOn()) return
  const state = note()
  const copies: Copies = {}
  for (const n of NAMES) {
    const at = settle(n, state.sections[n], validCopy(answer, n))
    if (at !== null) copies[n] = { at, data: mineOf(n) }
  }
  writeState(state)
  notePulled('settings', userId)
  if (!Object.keys(copies).length) return
  if ((await send(userId, copies)) && !isRetry) queued = { isPull: true, isRetry: true }
}

let running: Promise<void> | null = null
let queued: Options | null = null

/** one at a time */
export function syncSettings(options: Options = {}) {
  if (running) {
    queued = { isPull: queued?.isPull || options.isPull, isRetry: queued?.isRetry && options.isRetry }
    return
  }
  running = exchange(options).catch(() => {}).finally(() => {
    running = null
    const next = queued
    queued = null
    if (next) syncSettings(next)
  })
}

let timer = 0

/** sends what was waiting: the tab may be closing. the settings go without reading first, but the lists
 *  would erase what another device changed */
export async function flushSettings() {
  if (!timer) return
  clearTimeout(timer)
  timer = 0
  const { userId } = getSession()
  const state = readState()
  noteChanges(state)
  writeState(state)
  if (!userId || !isOn() || state.owner !== userId) return
  const { common, ...lists } = state.sections
  if (Object.values(lists).some(isWaiting)) syncSettings()
  if (isWaiting(common)) await send(userId, { common: { at: common.at, data: shared() } })
}

export function startSettingsSync() {
  subscribePrefs((isMine) => {
    if (!isMine) return
    clearTimeout(timer)
    timer = window.setTimeout(() => { timer = 0; syncSettings() }, SEND_AFTER_MS)
  })
  let lastUser: string | null = null
  subscribeSession(() => {
    const { userId } = getSession()
    if (userId === lastUser) return
    lastUser = userId
    if (userId) syncSettings({ isPull: readState().owner !== userId || !isPulled('settings', userId) })
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flushSettings() })
  window.addEventListener('pagehide', () => void flushSettings())
}
