import type { Channel } from './engine'
import { ask, forgetAccount } from './lib/keep'
import { forget, read, write } from './lib/storage'
import { getChannels, noteLive } from './twitch-lists'

const FOLLOWS_KEY = 'unblock.follows'

/** the account's last list, to show it while Twitch checks the account */
export const knownFollows = () => read<string[]>(FOLLOWS_KEY, [])
export const rememberFollows = (logins: string[]) => write(FOLLOWS_KEY, logins)
export function forgetFollows() {
  forget(FOLLOWS_KEY)
  forgetAccount()
}

export const withLocal = (account: string[], local: string[]) => [...new Set([...account, ...local])]

export const followedKey = (logins: string[], hasAccount: boolean) => `followed:${hasAccount ? '@' : ''}${logins}`

/** in the order you followed them, for the ones offline */
export async function askFollowed(logins: string[], hasAccount: boolean): Promise<Channel[]> {
  const channels = await ask(followedKey(logins, hasAccount), async () => {
    const rank = new Map(logins.map((login, i) => [login, i]))
    return (await getChannels(logins)).toSorted((a, b) => rank.get(a.login)! - rank.get(b.login)!)
  })
  // first.ts may have asked, with its own counts
  noteLive(channels)
  return channels
}
