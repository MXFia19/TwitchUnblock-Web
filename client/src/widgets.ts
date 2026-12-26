// Twitch extensions only run on twitch.tv: these are drawn here from public data
import { thirdPartyEmotes } from '../../public/assets/js/chat/emotes.js'
import { KNOWN_BOTS } from '../../public/assets/js/chat/view.js'
import { gql, type ExtensionPanel } from './engine'

export type Row = { name: string; value: number; image?: string }
export type Ranking = {
  id: 'points' | 'alltime' | 'chatters' | 'emotes' | 'cheers' | 'gifters'
  period?: 'DAY' | 'WEEK' | 'MONTH'
  rows: Row[]
}
export type WidgetEmote = { id: string; name: string; url: string }
export type EmoteGroup = { kind: 'tier' | 'follower' | 'bits' | 'cheer' | 'bttv' | 'ffz'; tier?: number; emotes: WidgetEmote[] }

export type Widget =
  | { kind: 'rankings'; rankings: Ranking[] }
  | { kind: 'emotes'; groups: EmoteGroup[] }
  /** from monday, how often the channel is live in each hour, 0 to 1 */
  | { kind: 'hours'; days: number[][] }

type Load = (channel: { login: string; channelId: string }) => Promise<Widget | null>

const LOADERS: Record<string, Load> = {
  uaw3vx1k0ttq74u9b2zfvt768eebh1: streamElements,
  wi08ebtatdc7oj83wtl9uxwz807l8b: topSupporters,
  '6t1ip2ejuoshyb63c9rq9rvacageuk': liveHours,
  '3yumzvi6r4wfycsk7vt1kbtto9s0n3': channelEmotes,
}

export const canDraw = (panel: ExtensionPanel) => panel.clientID in LOADERS

/** null when there is nothing to show */
export const loadWidget = (panel: ExtensionPanel) => LOADERS[panel.clientID](panel)

const TOP = 10

const twitchImage = (id: string) => `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0`

const rankings = (all: Ranking[]): Widget | null => {
  const filled = all.map((r) => ({ ...r, rows: r.rows.slice(0, TOP) })).filter((r) => r.rows.length > 0)
  return filled.length > 0 ? { kind: 'rankings', rankings: filled } : null
}

// StreamElements

type Amount = { id: string; emote: string; amount: number }
type ChatStats = { chatters?: { name: string; amount: number }[] } & Partial<Record<keyof typeof EMOTE_IMAGES, Amount[]>>

const EMOTE_IMAGES = {
  twitchEmotes: twitchImage,
  bttvEmotes: (id: string) => `https://cdn.betterttv.net/emote/${id}/2x`,
  ffzEmotes: (id: string) => `https://cdn.frankerfacez.com/emote/${id}/2`,
  sevenTVEmotes: (id: string) => `https://cdn.7tv.app/emote/${id}/2x.webp`,
}

async function streamElements({ login, channelId }: { login: string; channelId: string }) {
  const channel = await elements<{ _id: string; providerId: string }>(`channels/${login}`)
  if (channel?.providerId !== channelId) return null
  const [loyalty, now, always, stats] = await Promise.all([
    elements<{ loyalty?: { enabled: boolean } }>(`loyalty/${channel._id}`),
    elements<{ users?: Points[] }>(`points/${channel._id}/top?limit=25&offset=0`),
    elements<{ users?: Points[] }>(`points/${channel._id}/alltime?limit=25`),
    elements<ChatStats>(`chatstats/${login}/stats?limit=25`),
  ])
  const hasPoints = loyalty?.loyalty?.enabled
  return rankings([
    { id: 'points', rows: hasPoints ? people(now?.users) : [] },
    { id: 'alltime', rows: hasPoints ? people(always?.users) : [] },
    { id: 'chatters', rows: people(stats?.chatters?.map((c) => ({ username: c.name, points: c.amount }))) },
    { id: 'emotes', rows: topEmotes(stats) },
  ])
}

type Points = { username: string; points: number }

const people = (users: Points[] = []): Row[] =>
  users.filter((u) => u.points > 0 && !KNOWN_BOTS.has(u.username)).map((u) => ({ name: u.username, value: u.points }))

const topEmotes = (stats: ChatStats | null): Row[] =>
  (Object.keys(EMOTE_IMAGES) as (keyof typeof EMOTE_IMAGES)[])
    .flatMap((from) => (stats?.[from] ?? []).map((e) => ({ name: e.emote, value: e.amount, image: EMOTE_IMAGES[from](e.id) })))
    .sort((a, b) => b.value - a.value)

async function elements<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`https://api.streamelements.com/kappa/v2/${path}`, { signal: AbortSignal.timeout(8000) })
    return res.ok ? await res.json() as T : null
  } catch {
    return null
  }
}

// Streamlabs: its points are private, Twitch's own bits and gifts are not

type Leaders = { id: string; items: { edges: { node: { score?: number; user?: { login: string; displayName: string } | null } }[] } | null } | null

async function topSupporters({ login }: { login: string }) {
  const people = 'id items { edges { node { ... on UserLeaderboardItem { score user { login displayName } } } } }'
  const data = await gql(`query($l: String!) { user(login: $l) { channel { leaderboardSet { bits { ${people} } subGift { ${people} } } } } }`, { l: login }) as
    { user: { channel: { leaderboardSet: { bits: Leaders; subGift: Leaders } | null } | null } | null } | null
  const set = data?.user?.channel?.leaderboardSet
  return rankings([leaders('cheers', set?.bits), leaders('gifters', set?.subGift)])
}

function leaders(id: 'cheers' | 'gifters', board: Leaders | undefined): Ranking {
  const rows = (board?.items?.edges ?? []).flatMap(({ node: { score, user } }) => (
    // gifts from Twitch itself
    score && user && user.login !== 'twitch' ? [{ name: user.displayName, value: score }] : []
  ))
  return { id, rows, period: /-(DAY|WEEK|MONTH)-/.exec(board?.id ?? '')?.[1] as Ranking['period'] }
}

// Schedule From Videos

const HOUR = 3_600_000
const RECENT = 60 * 24 * HOUR

async function liveHours({ login }: { login: string }): Promise<Widget | null> {
  const data = await gql(`query($l: String!) { user(login: $l) {
    videos(first: 100, type: ARCHIVE, sort: TIME) { edges { node { recordedAt lengthSeconds } } }
  } }`, { l: login }) as { user: { videos: { edges: { node: { recordedAt: string; lengthSeconds: number } }[] } | null } | null } | null
  const lives = (data?.user?.videos?.edges ?? []).map(({ node }) => ({ start: Date.parse(node.recordedAt), length: node.lengthSeconds * 1000 }))
    // some channels keep streams from years ago
    .filter((x) => x.start > Date.now() - RECENT)
  return lives.length > 0 ? { kind: 'hours', days: hourShares(lives, Date.now()) } : null
}

const week = () => Array.from({ length: 7 }, () => Array<number>(24).fill(0))

export function hourShares(lives: { start: number; length: number }[], now: number) {
  const live = week()
  const all = week()
  const add = (to: number[][], start: number, end: number) => {
    for (let at = new Date(start).setMinutes(0, 0, 0); at < end; at += HOUR) {
      const hour = new Date(at)
      to[(hour.getDay() + 6) % 7][hour.getHours()] += Math.min(end, at + HOUR) - Math.max(start, at)
    }
  }
  for (const { start, length } of lives) add(live, start, Math.min(now, start + length))
  add(all, Math.min(...lives.map((x) => x.start)), now)
  return live.map((day, d) => day.map((time, h) => (all[d][h] ? Math.min(1, time / all[d][h]) : 0)))
}

// Emotes Showcase

type Emote = { id: string; token: string; type: string }

async function channelEmotes({ login, channelId }: { login: string; channelId: string }): Promise<Widget | null> {
  type Cheer = { id: string; prefix: string; type: string; tiers: { bits: number; images: { url: string }[] }[] }
  type Raw = {
    subscriptionProducts: { tier: string; emotes: Emote[] | null }[] | null
    cheer: { badgeTierEmotes: Emote[] | null; emotes: Cheer[] | null } | null
    channel: { localEmoteSets: { emotes: Emote[] | null }[] | null } | null
  }
  const [data, others] = await Promise.all([
    gql(`query($l: String!) { user(login: $l) {
      subscriptionProducts { tier emotes { id token type } }
      cheer {
        badgeTierEmotes(filter: ALL) { id token type }
        emotes { id prefix type tiers { bits images(theme: DARK, isAnimated: true, dpiScale: 2) { url } } }
      }
      channel { localEmoteSets { emotes { id token type } } }
    } }`, { l: login }) as Promise<{ user: Raw | null } | null>,
    thirdPartyEmotes(channelId, login) as Promise<{ bttv: WidgetEmote[]; ffz: WidgetEmote[] }>,
  ])
  const user = data?.user
  const local = (user?.channel?.localEmoteSets ?? []).flatMap((s) => s.emotes ?? [])
  const cheers = (user?.cheer?.emotes ?? []).filter((c) => c.type === 'CUSTOM')
  const groups: EmoteGroup[] = [
    ...(user?.subscriptionProducts ?? [])
      .map((p): EmoteGroup => ({ kind: 'tier', tier: Number(p.tier) / 1000, emotes: fromTwitch(p.emotes) }))
      .sort((a, b) => a.tier! - b.tier!),
    { kind: 'follower', emotes: fromTwitch(local.filter((e) => e.type === 'FOLLOWER')) },
    { kind: 'bits', emotes: fromTwitch(user?.cheer?.badgeTierEmotes) },
    { kind: 'cheer', emotes: cheers.flatMap((c) => c.tiers.map((x) => ({ id: c.id + x.bits, name: c.prefix + x.bits, url: x.images[0]?.url ?? '' }))) },
    { kind: 'bttv', emotes: others.bttv },
    { kind: 'ffz', emotes: others.ffz },
  ]
  const filled = groups.filter((g) => g.emotes.length > 0)
  return filled.length > 0 ? { kind: 'emotes', groups: filled } : null
}

const fromTwitch = (emotes: Emote[] | null | undefined): WidgetEmote[] =>
  (emotes ?? []).map((e) => ({ id: e.id, name: e.token, url: twitchImage(e.id) }))
