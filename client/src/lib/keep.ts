// what Twitch answered a moment ago, so a page already seen opens at once
import { store } from '../../../public/assets/js/store.js'
import { read, write } from './storage'

const KEPT_KEY = 'unblock.kept'
const KEEP_MS = 5 * 60_000
// the engine answers some failures with an empty list
const KEEP_EMPTY_MS = 30_000
const MAX_KEPT = 60
const MAX_SAVED = 400_000
/** also kept for the next visit: what home and the sidebar show */
const SAVED = /^(top|categories|all:categories|shelves|liked|recs|followed)(:|$)/
/** gone with the account */
const OF_ACCOUNT = /^(recs$|followed:@)/

declare global {
  interface Window { unblockFirst?: Record<string, Promise<unknown>> }
}

type Kept = { at: number; data: unknown }

// the lists carry a Set of what they already brought
const pack = (_: string, v: unknown) => (v instanceof Set ? { $set: [...v] } : v)
const unpack = (_: string, v: unknown) => (v && typeof v === 'object' && '$set' in v ? new Set(v.$set as unknown[]) : v)

const kept = new Map<string, Kept>()
try {
  for (const [key, it] of Object.entries(JSON.parse(read(KEPT_KEY, '{}'), unpack) as Record<string, Kept>)) kept.set(key, it)
} catch { /* not ours */ }
const asking = new Map<string, Promise<unknown>>()

const isYoung = ({ at }: Kept) => Math.abs(Date.now() - at) < KEEP_MS

const isEmpty = (data: unknown) => {
  const list = data && typeof data === 'object' && 'items' in data ? data.items : data
  return list == null || (Array.isArray(list) && !list.length)
}

export function recall<T>(key: string | undefined): T | undefined {
  const it = key === undefined ? undefined : kept.get(key)
  return it && isYoung(it) ? (it.data as T) : undefined
}

export function keep(key: string, data: unknown) {
  // last in line again, so the oldest ones leave first
  kept.delete(key)
  // the next pages follow the first one they came from
  kept.delete(`${key}+`)
  kept.set(key, { at: Date.now() - (isEmpty(data) ? KEEP_MS - KEEP_EMPTY_MS : 0), data })
  if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!)
}

/** two that ask at the same time share one answer */
export function ask<T>(key: string, load: () => Promise<T>): Promise<T> {
  const running = asking.get(key) as Promise<T> | undefined
  if (running) return running
  const answer = load().then((data) => {
    keep(key, data)
    return data
  }).finally(() => asking.delete(key))
  asking.set(key, answer)
  return answer
}

function save() {
  // another tab may have signed out
  const isOut = !store.token
  const mine = Object.fromEntries([...kept].filter(([key, it]) => SAVED.test(key) && isYoung(it) && !(isOut && OF_ACCOUNT.test(key))))
  const text = JSON.stringify(mine, pack)
  write(KEPT_KEY, text.length > MAX_SAVED ? '{}' : text)
}

export function forgetAccount() {
  for (const key of kept.keys()) if (OF_ACCOUNT.test(key)) kept.delete(key)
  save()
}

/** nothing is asked while the last answer is recent */
export function askOnce<T>(key: string, load: () => Promise<T>): Promise<T> {
  const known = recall<T>(key)
  return known === undefined ? ask(key, load) : Promise.resolve(known)
}

/** what first.ts asked is still on its way */
export function takeFirst() {
  for (const [key, answer] of Object.entries(window.unblockFirst ?? {})) ask(key, () => answer).catch(() => {})
}

export function startKeeping() {
  addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => { if (document.hidden) save() })
}
