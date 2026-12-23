// the anonymous count behind /stats (usage.js). only the published site counts
import * as usage from '../../public/assets/js/usage.js'
import { isCustomSource, playerPrefs } from './engine'

const PING_EVERY_MS = 15 * 60_000

/** read again after every wait: it can be turned off meanwhile */
const isShared = () => import.meta.env.PROD && Boolean(playerPrefs().prefs.shareUsage)

/** never the channel nor the title */
export const countPlay = (event: 'vod' | 'vod_fail' | 'vod_play_fail' | 'live_fail' | 'live_play_fail' | `live_${string}`) => usage.count(event, isShared())

/** which source served it */
export const countLive = (source = '') => countPlay(`live_${isCustomSource(source) ? 'custom' : source || 'unknown'}`)

export const countAdBreak = (info: { source: string | null; roll: string }) => usage.countAdBreak(isShared(), info as Parameters<typeof usage.countAdBreak>[1])

export function startUsage() {
  if (!import.meta.env.PROD) return
  void usage.ping(isShared)
  setInterval(() => void usage.ping(isShared), PING_EVERY_MS)
}

/** counts the account at once, without waiting for the next hour */
export const pingSignedIn = () => { if (import.meta.env.PROD) void usage.pingNow(isShared) }

/** off: the server forgets this browser */
export function onShareUsage(isOn: boolean) {
  if (!import.meta.env.PROD) return
  void (isOn ? usage.ping(isShared) : usage.forget())
}
