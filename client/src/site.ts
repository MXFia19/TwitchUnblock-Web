import { read, write } from './lib/storage'

export type Site = 'twitch' | 'kick'

const KEY = 'unblock.site'
let last: Site = read<string>(KEY, '') === 'kick' ? 'kick' : 'twitch'

/** the last one picked in Browse, where it opens again */
export const lastSite = () => last

export function rememberSite(site: Site) {
  last = site
  write(KEY, site)
}
