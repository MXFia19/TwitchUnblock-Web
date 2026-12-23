// where each recorded video was left follows the twitch account, here and in the apps. the worker
// keeps the furthest point of each one, and the list of the last ones watched
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { store } from '../../public/assets/js/store.js'
import { storedToken, subscribeWatched } from './engine'
import { read, write } from './lib/storage'
import { getSession, subscribeSession } from './session'

type Watched = { term: string; type: string; addedAt?: number }
/** by video id. it goes up when one is removed on some device, and older points stop counting */
type Removals = Record<string, number>
type Copy = { history?: Watched[]; progress?: Record<string, number>; gens?: Removals }

const CHECK_MS = 60_000
/** the worker's database has few writes a day */
const SEND_EVERY_MS = 10 * 60_000
const PAUSE_EVERY_MS = 60_000
/** a video does not wait longer than this for the account */
const READY_MS = 3000
/** the tab may have been open while the video went on in another device */
const FRESH_MS = 60_000
/** as the engine's own list */
const HISTORY_MAX = 30

// ── what this browser remembers. the previous interface used the same keys ──

const OWNER_KEY = 'tu_history_owner'
const REMOVALS_KEY = 'tu_sync_gens'
const stashKey = (userId: string) => `tu_history_acct_${userId}`

function removalsOf(userId: string): Removals {
  const saved = read<{ userId?: string; gens?: Removals }>(REMOVALS_KEY, {})
  return (saved.userId === userId && saved.gens) || {}
}

/** what was watched with another account stays out of this one */
function claimHistory(userId: string) {
  const owner = read<string | number | null>(OWNER_KEY, null)
  if (owner !== null && String(owner) !== userId) {
    write(stashKey(String(owner)), store.history)
    store.history = []
  }
  store.history = merged(store.history, read<Watched[]>(stashKey(userId), []))
  store.saveHistory()
  write(OWNER_KEY, userId)
  try { localStorage.removeItem(stashKey(userId)) } catch { /* no storage */ }
}

/** newest first, each one once */
function merged(...lists: Watched[][]) {
  const byTerm = new Map<string, Watched>()
  for (const item of lists.flat()) {
    const key = String(item.term).toLowerCase()
    if ((item.addedAt ?? 0) >= (byTerm.get(key)?.addedAt ?? 0)) byTerm.set(key, item)
  }
  return [...byTerm.values()].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0)).slice(0, HISTORY_MAX)
}

// ── reading ──

/** the account's list. only in memory: this browser may be set to keep none */
let theirs: Watched[] = []
/** account already asked for, answered or not */
let askedFor: string | null = null
/** account that did answer. nothing is sent before: the worker replaces the whole list */
let readFor: string | null = null

let lastRead = 0
let reads = 0
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** redraws the caller when the account's progress arrives */
export const useAccountProgress = () => useSyncExternalStore(subscribe, () => reads)

let reading = false
async function pull() {
  const { userId } = getSession()
  if (!userId || reading) return
  reading = true
  const copy = (await api.syncPull(userId)) as Copy | null
  reading = false
  // another account signed in meanwhile
  if (getSession().userId !== userId) return void pull()
  if (copy) {
    theirs = Array.isArray(copy.history) ? copy.history : []
    takeProgress(userId, copy)
    readFor = userId
    isDirty = isDirty || isAhead(copy)
  }
  askedFor = userId
  lastRead = Date.now()
  reads++
  for (const fn of listeners) fn()
}

function takeProgress(userId: string, { progress = {}, gens = {} }: Copy) {
  const known = removalsOf(userId)
  for (const [id, seconds] of Object.entries(progress)) {
    if (seconds > store.getProgress(id)) store.setProgress(id, seconds)
  }
  // removed elsewhere: the point here is from before, even if it is further
  for (const [id, count] of Object.entries(gens)) {
    if (count <= (known[id] ?? 0)) continue
    if (progress[id]) store.setProgress(id, progress[id])
    else store.forgetProgress(id)
  }
  write(REMOVALS_KEY, { userId, gens: { ...known, ...gens } })
}

/** watched here without an account, or a last send that never arrived */
function isAhead({ history = [], progress = {} }: Copy) {
  const { history: list, progress: mine } = outgoing()
  return list.some((h) => !history.some((x) => x.term === h.term)) || Object.entries(mine).some(([id, s]) => s > (progress[id] ?? 0))
}

/** before choosing where a video starts */
export function progressReady(): Promise<void> {
  if (askedFor && Date.now() - lastRead > FRESH_MS) {
    askedFor = null
    void pull()
  }
  const isReady = () => {
    const { status, userId } = getSession()
    return status !== 'checking' && (!userId || askedFor === userId)
  }
  if (isReady()) return Promise.resolve()
  return new Promise((resolve) => {
    const check = () => { if (isReady()) done() }
    const stops = [subscribe(check), subscribeSession(check)]
    const timer = setTimeout(done, READY_MS)
    function done() {
      clearTimeout(timer)
      for (const stop of stops) stop()
      resolve()
    }
  })
}

// ── sending ──

let isDirty = false
let lastBody = ''
let lastSend = 0

/** only the videos in the list: the worker already has the rest */
function outgoing() {
  const history = merged(store.history, theirs)
  const videos = history.filter((h) => h.type === 'vod').map((h) => [h.term, Math.round(store.getProgress(h.term))] as const)
  return { history, progress: Object.fromEntries(videos.filter(([, seconds]) => seconds > 0)) }
}

/** `after`: at least this long since the last one */
export async function flushProgress(after = 0) {
  const { userId } = getSession()
  if (!isDirty || !userId || !storedToken() || Date.now() - lastSend < after) return
  if (readFor !== userId) return pull()
  const data = { ...outgoing(), gens: removalsOf(userId) }
  const body = JSON.stringify(data)
  isDirty = false
  if (body === lastBody) return
  lastBody = body
  lastSend = Date.now()
  if ((await api.syncPush(userId, data)) || lastBody !== body) return
  lastBody = ''
  isDirty = true
}

/** a pause is a good moment: the video may go on in another device */
export const flushOnPause = () => void flushProgress(PAUSE_EVERY_MS)

export function startProgressSync() {
  subscribeWatched(() => { isDirty = true })
  let lastUser: string | null = null
  subscribeSession(() => {
    const { userId } = getSession()
    if (userId === lastUser) return
    lastUser = userId
    theirs = []
    askedFor = readFor = null
    isDirty = false
    lastBody = ''
    if (!userId) return
    claimHistory(userId)
    void pull()
  })
  setInterval(() => void flushProgress(SEND_EVERY_MS), CHECK_MS)
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flushProgress() })
  window.addEventListener('pagehide', () => void flushProgress())
}
