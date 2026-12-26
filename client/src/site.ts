import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { cssMs } from './lib/cssMs'
import { moveItems } from './lib/moveItems'
import { read, write } from './lib/storage'

export type Site = 'twitch' | 'kick'
export type AnySite = Site | 'all'

const KEY = 'unblock.site'
let last: AnySite = (['twitch', 'kick'] as const).find((s) => s === read<string>(KEY, '')) ?? 'all'

/** never none: an old backup can bring both off */
function pickedSites(): AnySite {
  const { prefs } = playerPrefs()
  if (prefs.showKick === false) return 'twitch'
  return prefs.showTwitch === false ? 'kick' : 'all'
}
/** what the switches say, while the page still catches up */
export const usePickedSites = () => useSyncExternalStore(subscribePrefs, pickedSites)

let held: AnySite | null = null
let release = 0
const listeners = new Set<() => void>()

export const shownSites = () => held ?? pickedSites()
export function subscribeShown(fn: () => void) {
  const stop = subscribePrefs(fn)
  listeners.add(fn)
  return () => { stop(); listeners.delete(fn) }
}
export const useShownSites = () => useSyncExternalStore(subscribeShown, shownSites)

export const isKickOn = () => shownSites() !== 'twitch'
export const useKickOn = () => useSyncExternalStore(subscribeShown, isKickOn)

/** the menu moves first: redoing the whole page at once would freeze its switch */
export function pickSites(change: () => void) {
  held = shownSites()
  change()
  clearTimeout(release)
  release = window.setTimeout(() => moveItems(() => {
    held = null
    for (const fn of listeners) fn()
  }), cssMs('--toggle-dur'))
}

/** the last one picked in Browse, where it opens again */
export function lastSite(): AnySite {
  const shown = shownSites()
  return shown === 'all' ? last : shown
}

export function rememberSite(site: AnySite) {
  last = site
  write(KEY, site)
}
