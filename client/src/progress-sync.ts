// where each recorded video was left follows the twitch account, here and in the apps. the worker
// keeps the furthest point of each one, and the list of the last ones watched
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { store } from '../../public/assets/js/store.js'
import { savedLength, savedProgress, saveProgress, storedToken, subscribeWatched } from './engine'
import { forgetPulled, isPulled, notePulled } from './lib/pulled'
import { forget, read, write } from './lib/storage'
import { getSession, subscribeSession } from './session'

type Watched = { term: string; type: string; addedAt?: number }
/** by video id. it goes up when one is removed on some device, and older points stop counting */
type Removals = Record<string, number>
type Copy = { history?: Watched[]; progress?: Record<string, number>; gens?: Removals }

const CHECK_MS = 60_000
/** the worker's database has few writes a day */
const SEND_EVERY_MS = 10 * 60_000
const PAUSE_EVERY_MS = 60_000
/** back and forth between tabs */
const HIDDEN_EVERY_MS = 2 * 60_000
/** a video does not wait longer than this for the account */
const READY_MS = 3000
/** the tab may have been open while the video went on in another device */
const FRESH_MS = 60_000
/** as the engine's own list */
const HISTORY_MAX = 30
/** the worker takes no more */
const REMOVALS_PER_SEND = 50

// ── what this browser remembers. the previous interface used the same keys ──

const OWNER_KEY = 'tu_history_owner'
const REMOVALS_KEY = 'tu_sync_gens'
const PENDING_KEY = 'tu_sync_resets'
const historyStash = (userId: string) => `tu_history_acct_${userId}`
const progressStash = (userId: string) => `tu_progress_acct_${userId}`

function removalsOf(userId: string): Removals {
  const saved = read<{ userId?: string; gens?: Removals }>(REMOVALS_KEY, {})
  return (saved.userId === userId && saved.gens) || {}
}

/** removed here and not sent yet */
function pendingOf(userId: string): string[] {
  const saved = read<{ userId?: string; ids?: string[] }>(PENDING_KEY, {})
  return (saved.userId === userId && saved.ids) || []
}

function historyOwner() {
  const owner = read<string | number | null>(OWNER_KEY, null)
  return owner === null ? null : String(owner)
}

/** what an account watched waits under its name: the next person here does not see it or send it */
function putAway(owner: string) {
  const progress = store.allProgress() as Record<string, number>
  write(historyStash(owner), store.history)
  write(progressStash(owner), progress)
  for (const id of Object.keys(progress)) store.forgetProgress(id)
  store.history = []
  store.saveHistory()
  forget(OWNER_KEY)
  forgetPulled('progress')
  forgetPulled('settings')
}

function takeBack(userId: string) {
  const owner = historyOwner()
  if (owner && owner !== userId) putAway(owner)
  store.history = merged(store.history, read<Watched[]>(historyStash(userId), []))
  store.saveHistory()
  takeFurthest(read<Record<string, number>>(progressStash(userId), {}))
  // as the previous page wrote it, without quotes
  try { localStorage.setItem(OWNER_KEY, userId) } catch { /* no storage */ }
  forget(historyStash(userId))
  forget(progressStash(userId))
}

function takeFurthest(progress: Record<string, number>) {
  for (const [id, seconds] of Object.entries(progress)) {
    if (seconds > store.getProgress(id)) store.setProgress(id, seconds)
  }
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

/** the part of the account's list this browser is set not to keep. sent back as it came */
let unkept: Watched[] = []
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

/** redraws the caller when the account's progress arrives, or a video is removed */
export const useAccountProgress = () => useSyncExternalStore(subscribe, () => reads)

function redraw() {
  reads++
  for (const fn of listeners) fn()
}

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
    takeCopy(userId, copy)
    readFor = userId
    notePulled('progress', userId)
    isDirty = isDirty || pendingOf(userId).length > 0 || isAhead(copy)
  }
  askedFor = userId
  lastRead = Date.now()
  redraw()
}

function takeCopy(userId: string, { history, progress = {}, gens = {} }: Copy) {
  const known = removalsOf(userId)
  const pending = new Set(pendingOf(userId))
  const list = (Array.isArray(history) ? history : []).filter((h) => !pending.has(h.term))
  takeFurthest(Object.fromEntries(Object.entries(progress).filter(([id]) => !pending.has(id))))
  // removed elsewhere: the point here is from before, even if it is further
  for (const [id, count] of Object.entries(gens)) {
    if (pending.has(id) || count <= (known[id] ?? 0)) continue
    if (progress[id]) store.setProgress(id, progress[id])
    else store.forgetProgress(id)
    if (!list.some((h) => h.term === id)) store.history = store.history.filter((h: Watched) => h.term !== id)
  }
  write(REMOVALS_KEY, { userId, gens: { ...known, ...gens } })
  const hidden = store.hiddenTypes()
  unkept = list.filter((h) => hidden.has(h.type))
  store.history = merged(store.history, list.filter((h) => !hidden.has(h.type)))
  store.saveHistory()
}

/** watched or removed here without an account, or a last send that never arrived */
function isAhead({ history = [], progress = {} }: Copy) {
  const { history: list, progress: mine } = outgoing()
  return list.some((h) => !history.some((x) => x.term === h.term)) || Object.entries(mine).some(([id, s]) => s > (progress[id] ?? 0))
}

/** videos waiting for the account */
let waiting = 0

/** before choosing where a video starts */
export function progressReady(): Promise<void> {
  if (Date.now() - lastRead > FRESH_MS) {
    askedFor = null
    void pull()
  }
  const isReady = () => {
    const { status, userId } = getSession()
    return status !== 'checking' && (!userId || askedFor === userId)
  }
  if (isReady()) return Promise.resolve()
  waiting++
  return new Promise((resolve) => {
    const check = () => { if (isReady()) done() }
    const stops = [subscribe(check), subscribeSession(check)]
    const timer = setTimeout(done, READY_MS)
    function done() {
      waiting--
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
  const history = merged(store.history, unkept)
  const videos = history.filter((h) => h.type === 'vod').map((h) => [h.term, Math.round(store.getProgress(h.term))] as const)
  return { history, progress: Object.fromEntries(videos.filter(([, seconds]) => seconds > 0)) }
}

/** `after`: at least this long since the last one */
export async function flushProgress(after = 0) {
  const { userId } = getSession()
  if (!isDirty || !userId || !storedToken() || Date.now() - lastSend < after) return
  if (readFor !== userId) {
    await pull()
    if (readFor !== userId) return
  }
  const reset = pendingOf(userId)
  const data = { ...outgoing(), gens: removalsOf(userId), ...(reset.length > 0 && { reset }) }
  const body = JSON.stringify(data)
  isDirty = false
  if (body === lastBody) return
  lastBody = body
  lastSend = Date.now()
  const answer = (await api.syncPush(userId, data)) as { gens?: Removals } | false
  if (answer) return settleRemovals(userId, reset, answer.gens)
  if (lastBody !== body) return
  lastBody = ''
  isDirty = true
}

/** only these: one removed elsewhere waits for the next read, which also corrects the point here */
function settleRemovals(userId: string, sent: string[], gens: Removals = {}) {
  if (!sent.length) return
  const counts = Object.fromEntries(sent.flatMap((id) => (gens[id] ? [[id, gens[id]]] : [])))
  write(REMOVALS_KEY, { userId, gens: { ...removalsOf(userId), ...counts } })
  write(PENDING_KEY, { userId, ids: pendingOf(userId).filter((id) => !sent.includes(id)) })
}

/** out of the list, here and in the account. opened again, it starts over */
export function removeWatched(id: string) {
  store.removeHistory(id)
  store.forgetProgress(id)
  redraw()
  // Twitch may not have confirmed the session yet
  const userId = historyOwner()
  if (!userId) return
  write(PENDING_KEY, { userId, ids: [...new Set([...pendingOf(userId), id])].slice(-REMOVALS_PER_SEND) })
  isDirty = true
  void flushProgress()
}

/** as the apps keep them in a backup. `length` is ours, for the bar under the picture */
export type LeftVideo = { id: string; title: string; position: number; addedAt: number; length?: number; thumb?: string; streamer?: string }

type WatchedVideo = Watched & { display: string; thumb?: string; streamer?: string }

export function leftVideos(): LeftVideo[] {
  return (store.history as WatchedVideo[]).flatMap(({ term: id, type, display: title, thumb, streamer, addedAt = 0 }) => {
    const position = type === 'vod' ? Math.round(savedProgress(id)) : 0
    return position > 30 ? [{ id, title, position, addedAt, length: savedLength(id), thumb, streamer }] : []
  })
}

/** from a backup. the furthest point stays. returns how many moved forward */
export function addLeftVideos(videos: LeftVideo[]) {
  if (store.hiddenTypes().has('vod')) return 0
  const ahead = videos.filter((v) => v.position > savedProgress(v.id))
  const items = videos.map(({ id, title, thumb, streamer, addedAt }) => ({ term: id, type: 'vod', display: title, thumb, streamer, addedAt }))
  store.history = merged(items, store.history)
  store.saveHistory()
  for (const { id, position, length = 0 } of ahead) saveProgress(id, position, length)
  redraw()
  return ahead.length
}

/** a pause is a good moment: the video may go on in another device */
export const flushOnPause = () => void flushProgress(PAUSE_EVERY_MS)

export function startProgressSync() {
  subscribeWatched(() => {
    isDirty = true
    // if the send never arrives, the next visit reads the account and finds out
    forgetPulled('progress')
  })
  let lastUser: string | null = null
  const tidy = () => {
    const owner = historyOwner()
    if (owner && !storedToken()) putAway(owner)
  }
  tidy()
  subscribeSession(() => {
    tidy()
    const { userId } = getSession()
    if (userId === lastUser) return
    lastUser = userId
    unkept = []
    askedFor = readFor = null
    isDirty = false
    lastBody = ''
    lastRead = 0
    if (userId) {
      takeBack(userId)
      const canWait = !waiting && !pendingOf(userId).length && isPulled('progress', userId)
      if (!canWait) void pull()
    }
    redraw()
  })
  // after the engine read it again (followOtherTabs)
  window.addEventListener('storage', (e) => { if (e.key === 'twitch_vod_history') redraw() })
  setInterval(() => void flushProgress(SEND_EVERY_MS), CHECK_MS)
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flushProgress(HIDDEN_EVERY_MS) })
  window.addEventListener('pagehide', () => void flushProgress())
}
