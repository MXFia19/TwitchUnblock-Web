import { useSyncExternalStore } from 'react'

type Count = { viewers: number; at: number; isEvent: boolean }

// the live events come every 30 s
const FRESH_MS = 90_000

const counts = new Map<string, Count>()
const listeners = new Set<() => void>()

const fresh = (login: string) => {
  const count = counts.get(login)
  return count && Date.now() - count.at < FRESH_MS ? count : null
}

export function noteViewers(channels: { login: string; viewers: number }[], isEvent = false) {
  for (const { login, viewers } of channels) {
    // Twitch's api runs behind its events, so it would undo them
    if (!isEvent && fresh(login)?.isEvent) continue
    counts.set(login, { viewers, at: Date.now(), isEvent })
  }
  for (const fn of listeners) fn()
}

export const noteEnd = (login: string) => { counts.delete(login) }

/** a list said so a moment ago */
export const isLiveNow = (login: string) => fresh(login) !== null

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** the same number everywhere the channel shows. `viewers` is what that list brought */
export const useViewers = (login: string, viewers: number) =>
  useSyncExternalStore(subscribe, () => fresh(login)?.viewers ?? viewers)
