import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { read, write } from './lib/storage'

export type Site = 'twitch' | 'kick'
export type AnySite = Site | 'all'

const KEY = 'unblock.site'
let last: AnySite = (['twitch', 'kick'] as const).find((s) => s === read<string>(KEY, '')) ?? 'all'

export const isKickOn = () => playerPrefs().prefs.showKick !== false
export const useKickOn = () => useSyncExternalStore(subscribePrefs, isKickOn)

/** never none: an old backup can bring both off */
export function shownSites(): AnySite {
  if (!isKickOn()) return 'twitch'
  return playerPrefs().prefs.showTwitch === false ? 'kick' : 'all'
}
export const useShownSites = () => useSyncExternalStore(subscribePrefs, shownSites)

/** the last one picked in Browse, where it opens again */
export function lastSite(): AnySite {
  const shown = shownSites()
  return shown === 'all' ? last : shown
}

export function rememberSite(site: AnySite) {
  last = site
  write(KEY, site)
}
