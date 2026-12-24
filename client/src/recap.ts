// Twitch brings out the yearly recap in December. home says so once this account has one, and
// still in January
import { useSyncExternalStore } from 'react'
import { connect, hasRecap } from './connect'
import { read, write } from './lib/storage'

type Category = { id: string | null; name: string; displayName: string; boxArt: string | null }
export type Recap = {
  year: number | null
  years: number[]
  recap: {
    viewer: {
      hoursWatched: number; daysWatched: number; chats: number; subsGifted: number; hypeTrains: number; clips: number
      channels: { login: string; name: string; avatar: string | null; hours: number }[]
      categories: Category[]
      emotes: { id: string; text: string; count: number }[]
    } | null
    creator: {
      hoursStreamed: number; streams: number; peakViewers: number; hoursWatchedByViewers: number; newFollowers: number
      newSubs: number; chatMessages: number; clips: number; hypeTrains: number; categories: Category[]
    } | null
  } | null
}

export const hasAny = (part: object | null | undefined) => Boolean(part) && Object.values(part!).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))

/** years. the same keys as the previous page */
const SEEN_KEY = 'tu_recap_seen'
const READY_KEY = 'tu_recap_ready'
const CHECKED_KEY = 'tu_recap_checked'
const CHECK_EVERY_MS = 6 * 60 * 60_000

/** the year to announce now. null from February to November */
function season() {
  const now = new Date()
  const month = now.getUTCMonth()
  if (month === 11) return now.getUTCFullYear()
  return month === 0 ? now.getUTCFullYear() - 1 : null
}

function announced() {
  const year = season()
  return year && hasRecap() && read(READY_KEY, 0) === year && year > read(SEEN_KEY, 0) ? year : null
}

const listeners = new Set<() => void>()
const draw = () => { for (const fn of listeners) fn() }
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  const off = connect.onChange(fn)
  return () => { listeners.delete(fn); off() }
}
/** null: nothing to say */
export const useRecapYear = () => useSyncExternalStore(subscribe, announced)

/** closed or opened: that year is not announced again */
export function seeRecap(year: number) {
  if (year <= read(SEEN_KEY, 0)) return
  write(SEEN_KEY, year)
  draw()
}

async function check() {
  const year = season()
  if (!year || !hasRecap() || year <= read(SEEN_KEY, 0) || read(READY_KEY, 0) === year) return
  if (Date.now() - read(CHECKED_KEY, 0) < CHECK_EVERY_MS) return
  // written first: a failure waits too
  write(CHECKED_KEY, Date.now())
  const found = await connect.request<Recap>('recap.get', { year }).catch(() => null)
  if (found?.year !== year || !(hasAny(found.recap?.viewer) || hasAny(found.recap?.creator))) return
  write(READY_KEY, year)
  draw()
}

export function startRecap() {
  connect.onChange(() => void check())
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check() })
}
