import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { read, write } from './lib/storage'

export type Site = 'twitch' | 'kick'

const KEY = 'unblock.site'
let last: Site = read<string>(KEY, '') === 'kick' ? 'kick' : 'twitch'

export const isKickOn = () => playerPrefs().prefs.showKick !== false
export const useKickOn = () => useSyncExternalStore(subscribePrefs, isKickOn)

/** the last one picked in Browse, where it opens again */
export const lastSite = (): Site => (isKickOn() ? last : 'twitch')

export function rememberSite(site: Site) {
  last = site
  write(KEY, site)
}
