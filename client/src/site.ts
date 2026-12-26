import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { read, write } from './lib/storage'

export type Site = 'twitch' | 'kick'
export type AnySite = Site | 'all'

const KEY = 'unblock.site'
let last: AnySite = (['kick', 'all'] as const).find((s) => s === read<string>(KEY, '')) ?? 'twitch'

export const isKickOn = () => playerPrefs().prefs.showKick !== false
export const useKickOn = () => useSyncExternalStore(subscribePrefs, isKickOn)

/** the last one picked in Browse, where it opens again */
export const lastSite = (): AnySite => (isKickOn() ? last : 'twitch')

export function rememberSite(site: AnySite) {
  last = site
  write(KEY, site)
}
