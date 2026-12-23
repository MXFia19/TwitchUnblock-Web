// channels pinned on top. same format as the previous interface
import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs, type Channel } from './engine'

type Lists = { pinned: string[] }

const NONE: never[] = []
const read = <K extends keyof Lists>(key: K): Lists[K] => (playerPrefs().prefs[key] as Lists[K] | undefined) ?? NONE

function save<K extends keyof Lists>(key: K, list: Lists[K]) {
  const { prefs, savePrefs } = playerPrefs()
  prefs[key] = list
  savePrefs()
}

const useList = <K extends keyof Lists>(key: K) => useSyncExternalStore(subscribePrefs, () => read(key))

export const usePinned = () => useList('pinned')

export function togglePin(login: string) {
  const pins = read('pinned')
  save('pinned', pins.includes(login) ? pins.filter((l) => l !== login) : [...pins, login])
}

/** live channels stay before offline ones, each part with its pinned channels first */
export function pinnedFirst(channels: Channel[], pins: string[]) {
  const rank = (c: Channel) => (c.stream ? 0 : 2) + (pins.includes(c.login) ? 0 : 1)
  return pins.length ? channels.toSorted((a, b) => rank(a) - rank(b)) : channels
}
