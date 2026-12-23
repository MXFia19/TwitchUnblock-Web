// the chat settings and the vod speed follow the twitch account, here and in the iphone app. the
// worker keeps them with the date of their last change, and the newest wins
import * as api from '../../public/assets/js/api.js'
import { CHAT_ALT_COLORS, FAVORITE_EMOTES_MAX, HIDDEN_EMOTES_MAX, validEmoteCode } from '../../public/assets/js/chat/view.js'
import { validSpeed } from '../../public/assets/js/player.js'
import { DEFAULT_PREFS } from '../../public/assets/js/store.js'
import { applyChatPrefs } from './chat/engine-chat'
import { playerPrefs, storedToken, subscribePrefs } from './engine'
import { getSession, subscribeSession } from './session'

type Settings = Record<string, unknown>

const DEFAULTS = DEFAULT_PREFS as Settings
/** after the last change, so several go together */
const SEND_AFTER_MS = 4000

// ── what is shared. undefined: a value this site does not know ──

const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined)

/** `clean` returns null for what it rejects */
const list = (max: number, clean: (s: string) => string | null, keep: 'first' | 'last' = 'first') => (v: unknown) => {
  if (!Array.isArray(v)) return undefined
  const all = [...new Set(v.flatMap((x) => (typeof x === 'string' ? clean(x) ?? [] : [])))]
  return keep === 'first' ? all.slice(0, max) : all.slice(-max)
}

const word = (s: string) => s.trim().toLowerCase().slice(0, 100) || null
const login = (s: string) => (/^\w{1,25}$/.test(s) ? s.toLowerCase() : null)
const emote = (s: string) => (validEmoteCode(s) ? s : null)
const tag = (s: string) => {
  const name = s.trim().replace(/^#+/, '').toLowerCase()
  return /^[\p{L}\p{N}]{1,25}$/u.test(name) ? name : null
}

/** the order matters: the fingerprint is taken from it, and the saved ones already use it */
const SHARED: Record<string, (v: unknown) => unknown> = {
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
}
const KEYS = Object.keys(SHARED)
const LISTS = ['mutedWords', 'highlightWords', 'blockedUsers', 'hiddenEmotes', 'favoriteEmotes', 'hiddenTags']
/** the ones that joined later, at the end of the list */
const ADDED_LATER = ['hiddenEmotes', 'favoriteEmotes', 'hideGiftSubs', 'hiddenTags', 'chatAltBg']

const shared = (from: Settings = playerPrefs().prefs): Settings =>
  Object.fromEntries(KEYS.map((k) => [k, from[k] ?? DEFAULTS[k] ?? null]))

/** fnv-1a, as the previous interface: another one would read as a change on every browser */
function sumOf(value: unknown) {
  const text = JSON.stringify(value) ?? ''
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return `${(h >>> 0).toString(36)}.${text.length}`
}

// ── what this browser remembers. the previous interface used the same keys ──

type State = {
  /** the account the dates belong to */
  owner: string | null
  /** last change here, in ms. 0: none yet for this account */
  at: number
  /** the server's date at the last exchange */
  server: number
  /** fingerprint of the settings at `at` */
  sum: string | null
}

const STATE_KEY = 'tu_prefs_sync'
const stashKey = (userId: string) => `tu_prefs_acct_${userId}`

function read(key: string) {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* no storage */ }
}

function readState(): State {
  const saved = read(STATE_KEY)
  const { at, srv, sum } = saved?.sec?.common ?? {}
  return { owner: saved?.owner ?? null, at: Number(at) || 0, server: Number(srv) || 0, sum: sum ?? null }
}
const writeState = ({ owner, at, server, sum }: State) => write(STATE_KEY, { owner, sec: { common: { at, srv: server, sum } } })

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
function noteChanges(state: State) {
  const sum = sumOf(shared())
  if (state.sum === sum) return
  if (state.sum !== null && !onlyGrew(state.sum)) state.at = Math.max(Date.now(), state.server + 1)
  state.sum = sum
}

/** another account signed in: each one keeps its own settings, or they would end up in the other */
function adopt(state: State, userId: string) {
  if (state.owner === userId) return
  if (state.owner) swapAccount(state.owner, userId)
  Object.assign(state, { owner: userId, at: 0, server: 0, sum: sumOf(shared()) })
}

function swapAccount(from: string, to: string) {
  write(stashKey(from), shared())
  apply({ ...shared(DEFAULTS), ...read(stashKey(to)) })
  try { localStorage.removeItem(stashKey(to)) } catch { /* no storage */ }
}

function apply(settings: Settings) {
  const { prefs, savePrefs } = playerPrefs()
  for (const k of KEYS) {
    const value = Object.hasOwn(settings, k) ? SHARED[k]?.(settings[k]) : undefined
    if (value !== undefined) prefs[k] = value
  }
  savePrefs()
  applyChatPrefs()
}

// ── exchange with the worker ──

type Copy = { at: number; data: Settings }

function validCopy(answer: { sections?: { common?: Copy } } | null) {
  const copy = answer?.sections?.common
  return copy && copy.at > 0 && copy.data && typeof copy.data === 'object' && !Array.isArray(copy.data) ? copy : null
}

/** first time on this account: what it has, plus the lists of this browser */
function withMyLists(theirs: Settings): Settings {
  const mine = shared()
  const both = (k: string) => [...(Array.isArray(theirs[k]) ? theirs[k] : []), ...(mine[k] as string[])]
  return { ...theirs, ...Object.fromEntries(LISTS.map((k) => [k, SHARED[k]?.(both(k))])) }
}

/** takes the server's copy when it wins. returns the date to send ours with, or null */
function settle(state: State, copy: Copy | null): number | null {
  // the defaults are never sent. date 1: any change made elsewhere wins
  if (!copy) return state.at || (sumOf(shared()) === sumOf(shared(DEFAULTS)) ? null : 1)
  const isFirst = state.at === 0
  if (!isFirst && state.at > state.server) {
    if (copy.at === state.server || copy.at < state.at) return state.at
    // sent while a tab was closing, without waiting for the answer
    if (copy.at === state.at) { state.server = copy.at; return null }
  } else if (!isFirst && copy.at === state.server) return null

  const next = isFirst ? withMyLists(copy.data) : copy.data
  apply(next)
  const isSame = sumOf(next) === sumOf(copy.data)
  Object.assign(state, { sum: sumOf(shared()), server: copy.at, at: isSame ? copy.at : Math.max(Date.now(), copy.at + 1) })
  return isSame ? null : state.at
}

/** true when the server had something newer */
async function send(userId: string, at: number): Promise<boolean> {
  const before = readState().at
  const answer = await api.prefsPush(userId, { common: { at, data: shared() } })
  const state = readState()
  if (!answer || getSession().userId !== userId || state.owner !== userId) return false
  const copy = validCopy(answer)
  if (!copy || !answer.accepted?.includes('common')) return true
  // changed again meanwhile: it goes in the next one
  if (state.at === before) state.at = copy.at
  writeState({ ...state, server: copy.at })
  return false
}

type Options = { /** read even with nothing to send */ isPull?: boolean; isRetry?: boolean }

/** no token: signed out in another tab */
const isOn = () => Boolean(storedToken()) && playerPrefs().prefs.syncSettings !== false

async function exchange({ isPull = false, isRetry = false }: Options) {
  const { userId } = getSession()
  const note = () => {
    const state = readState()
    noteChanges(state)
    if (userId && isOn()) adopt(state, userId)
    writeState(state)
    return state
  }
  const { at, server } = note()
  if (!userId || !isOn() || (!isPull && at <= server)) return
  // nothing is sent without reading first
  const answer = await api.prefsPull(userId)
  if (!answer || getSession().userId !== userId || !isOn()) return
  const state = note()
  const sendAt = settle(state, validCopy(answer))
  writeState(state)
  if (sendAt === null) return
  if ((await send(userId, sendAt)) && !isRetry) queued = { isPull: true, isRetry: true }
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

/** sends what was waiting, without reading: the tab may be closing */
export async function flushSettings() {
  if (!timer) return
  clearTimeout(timer)
  timer = 0
  const { userId } = getSession()
  const state = readState()
  noteChanges(state)
  writeState(state)
  if (userId && isOn() && state.owner === userId && state.at > state.server) await send(userId, state.at)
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
    if (userId) syncSettings({ isPull: true })
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flushSettings() })
  window.addEventListener('pagehide', () => void flushSettings())
}
