// channels from both sites in one list
import { searchChannels, type ChannelHit } from './engine'
import { searchKick, type KickHit } from './kick'
import { inTurns } from './lib/inTurns'
import type { AnySite } from './site'

const MAX = 7
// a slow answer from Kick does not hold Twitch's
const KICK_WAIT_MS = 800

export type Hit = ChannelHit | KickHit

export const isLiveHit = (c: Hit) => c.viewers != null || ('isLive' in c && c.isLive)

/** one from each site in turn, after the exact name: live, then offline */
function mixed(q: string, twitch: ChannelHit[], kick: KickHit[]) {
  // the name can be in another alphabet
  const isExact = (c: Hit) => [c.name, c.login.replace('kick/', '')].some((x) => x.toLowerCase() === q.toLowerCase())
  const rank = (c: Hit) => (!isExact(c) ? 2 : isLiveHit(c) ? 0 : 1)
  return inTurns(twitch, kick).toSorted((a, b) => rank(a) - rank(b)).slice(0, MAX)
}

/** `others` is what shows beside them. `late`: all of them again when Kick was slow, or null */
export async function searchBoth(q: string, sites: AnySite, others: Promise<unknown[]> = Promise.resolve([])) {
  const kick = sites !== 'twitch' ? searchKick(q).catch(() => []) : Promise.resolve([])
  const soon = Promise.race([kick, new Promise<KickHit[]>((done) => { setTimeout(done, KICK_WAIT_MS, []) })])
  const [twitch, rest] = await Promise.all([sites === 'kick' ? [] : searchChannels(q).catch(() => []), others])
  const onKick = await (twitch.length || rest.length ? soon : kick)
  return {
    channels: mixed(q, twitch, onKick),
    // at the end, or the list would move under the pointer
    late: kick.then((all): Hit[] | null => (all === onKick ? null : [...twitch, ...all])),
  }
}
