import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs, type Channel } from '../engine'
import { watchedSeconds } from '../watch-time'

export const FOLLOW_SORTS = ['viewers', 'watched', 'recent', 'name'] as const
export type FollowSort = (typeof FOLLOW_SORTS)[number]

const saved = () => FOLLOW_SORTS.find((s) => s === playerPrefs().prefs.followSort) ?? 'viewers'

export const useFollowSort = () => useSyncExternalStore(subscribePrefs, saved)

export function setFollowSort(sort: FollowSort) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.followSort = sort
  savePrefs()
}

/** the order as you followed them, for the ones offline */
export function asFollowed(channels: Channel[], follows: string[]) {
  const rank = new Map(follows.map((login, i) => [login, i]))
  return channels.toSorted((a, b) => rank.get(a.login)! - rank.get(b.login)!)
}

const time = (date?: string | null) => (date ? Date.parse(date) || 0 : 0)

function comparer(sort: FollowSort): (a: Channel, b: Channel) => number {
  if (sort === 'name') return (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  if (sort === 'recent') return (a, b) => time(b.stream?.startedAt ?? b.lastEnd) - time(a.stream?.startedAt ?? a.lastEnd)
  if (sort === 'viewers') return () => 0
  const seconds = watchedSeconds()
  return (a, b) => (seconds.get(b.login) ?? 0) - (seconds.get(a.login) ?? 0)
}

/** live first. the ones that tie go by viewers */
export function sortFollowed(channels: Channel[], sort: FollowSort): Channel[] {
  const compare = comparer(sort)
  const live = channels.filter((c) => c.stream).sort((a, b) => compare(a, b) || b.stream!.viewers - a.stream!.viewers)
  return [...live, ...channels.filter((c) => !c.stream).sort(compare)]
}
