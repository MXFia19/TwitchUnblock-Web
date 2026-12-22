import type { Channel } from '../engine'

/** live first, most watched on top, then offline in follow order */
export function sortFollowed(channels: Channel[], follows: string[]): Channel[] {
  const rank = (c: Channel) => follows.indexOf(c.login)
  const live = channels.filter((c) => c.stream).sort((a, b) => b.stream!.viewers - a.stream!.viewers)
  const offline = channels.filter((c) => !c.stream).sort((a, b) => rank(a) - rank(b))
  return [...live, ...offline]
}
