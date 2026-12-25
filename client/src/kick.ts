// Kick's public data, asked from the browser and without an account
import { useCallback, useMemo } from 'react'
import type { About, Channel, Stream } from './engine'
import { useAsync } from './lib/useAsync'
import { useKickSaved, type KickSaved } from './lists'
import { noteLive } from './twitch-lists'

const API = 'https://kick.com/api'
const TIMEOUT_MS = 10_000
const LIVES_EVERY_MS = 120_000
const FRESH_MS = 60_000
const AT_ONCE = 6
const MAX_HITS = 5

const PREFIX = 'kick/'
/** its login everywhere else: also its path here, and never a Twitch name */
export const kickLogin = (slug: string) => `${PREFIX}${slug}`
export const isKick = (login: string) => login.startsWith(PREFIX)

async function ask<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: 'omit' })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`kick: ${res.status}`)
  return res.json() as Promise<T>
}

const thumbOf = (id: number) => `https://web.kick.com/api/v1/channels/${id}/thumbnail.jpeg?height=360`

// "2026-12-25 13:12:31", in utc
const isoOf = (date: string) => (date.includes('T') ? date : `${date.replace(' ', 'T')}Z`)

type RawUser = { username: string; bio?: string | null; profile_pic?: string | null } & Partial<Record<(typeof SOCIALS)[number][0], string | null>>
type RawLive = {
  channel_id: number; session_title: string | null; start_time: string; viewer_count: number
  categories: { name: string }[]; tags: string[] | null
}
type RawChannel = {
  id: number; slug: string; followers_count: number | string
  user: RawUser; livestream: RawLive | null
  subscriber_badges?: { months: number; badge_image: { src: string } }[]
}

const SOCIALS = [
  ['instagram', 'Instagram', 'https://www.instagram.com/'],
  ['twitter', 'X', 'https://x.com/'],
  ['youtube', 'YouTube', 'https://www.youtube.com/'],
  ['discord', 'Discord', 'https://discord.gg/'],
  ['tiktok', 'TikTok', 'https://www.tiktok.com/@'],
  ['facebook', 'Facebook', 'https://www.facebook.com/'],
] as const

// some type the whole address, others only their name
function socialUrl(value: string, base: string) {
  if (/^https?:\/\//i.test(value)) return value
  if (/^[\w-]+\.[\w.-]+\//.test(value)) return `https://${value}`
  return base + encodeURI(base.endsWith('@') ? value.replace(/^@/, '') : value)
}

export type KickChannel = {
  id: number
  slug: string
  login: string
  name: string
  avatar: string
  about: About
  badges: { months: number; url: string }[]
  stream: Stream | null
}

function streamOf(c: Pick<KickChannel, 'id' | 'login' | 'name' | 'avatar'>, live: { title: string | null; startedAt: string; viewers: number; game?: string; tags?: string[] | null }): Stream {
  return {
    login: c.login, name: c.name, avatar: c.avatar, title: live.title ?? '', game: live.game ?? '', gameId: '',
    viewers: live.viewers, thumb: thumbOf(c.id), startedAt: isoOf(live.startedAt), tags: live.tags ?? [],
  }
}

/** null: there is no such channel */
export async function getKickChannel(slug: string): Promise<KickChannel | null> {
  const raw = await ask<RawChannel>(`v2/channels/${slug}`)
  if (!raw) return null
  const { user, livestream: live } = raw
  const channel = { id: raw.id, slug: raw.slug, login: kickLogin(raw.slug), name: user.username, avatar: user.profile_pic ?? '' }
  const stream = live && streamOf(channel, { title: live.session_title, startedAt: live.start_time, viewers: live.viewer_count, game: live.categories[0]?.name, tags: live.tags })
  noteKick({ ...channel, lastEnd: null, stream })
  return {
    ...channel,
    stream,
    about: {
      description: user.bio ?? '',
      followers: Number(raw.followers_count) || 0,
      socials: SOCIALS.flatMap(([key, name, base]) => (user[key] ? [{ name, title: '', url: socialUrl(user[key], base) }] : [])),
      panels: [],
    },
    badges: (raw.subscriber_badges ?? []).map((b) => ({ months: b.months, url: b.badge_image.src })).sort((a, b) => b.months - a.months),
  }
}

export type KickHit = { slug: string; name: string; avatar: string; isLive: boolean }

export async function searchKick(q: string): Promise<KickHit[]> {
  type Raw = { channels?: { slug: string; isLive?: boolean; user: { username: string; profilePic?: string | null } }[] }
  const found = await ask<Raw>(`search?searched_word=${encodeURIComponent(q)}`)
  return (found?.channels ?? []).slice(0, MAX_HITS)
    .map((c) => ({ slug: c.slug, name: c.user.username, avatar: c.user.profilePic ?? '', isLive: Boolean(c.isLive) }))
}

// what each channel was a moment ago, so following one more does not ask for all
const known = new Map<string, { at: number; channel: Channel }>()

function noteKick(channel: Channel) {
  known.set(channel.login, { at: Date.now(), channel })
  noteLive([channel])
}

type RawLiveOnly = { data: { session_title: string | null; created_at: string; viewers: number; category: { name: string } | null } | null }

// null: Kick did not answer, and nothing is known from before
async function readLive({ id, slug, name, avatar }: KickSaved): Promise<Channel | null> {
  const login = kickLogin(slug)
  const before = known.get(login)
  if (before && Date.now() - before.at < FRESH_MS) return before.channel
  try {
    const live = (await ask<RawLiveOnly>(`v2/channels/${slug}/livestream`))?.data
    const stream = live ? streamOf({ id, login, name, avatar }, { title: live.session_title, startedAt: live.created_at, viewers: live.viewers, game: live.category?.name }) : null
    noteKick({ login, name, avatar, lastEnd: null, stream })
  } catch { /* the last answer stays, if any */ }
  return known.get(login)?.channel ?? null
}

async function readLives(saved: KickSaved[]) {
  const answers: (Channel | null)[] = []
  const left = [...saved.entries()]
  const work = async () => {
    for (let next = left.shift(); next; next = left.shift()) answers[next[0]] = await readLive(next[1])
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work))
  if (answers.every((c) => !c)) throw new Error('kick: no answer')
  return answers.map((c, i) => c ?? { login: kickLogin(saved[i].slug), name: saved[i].name, avatar: saved[i].avatar, lastEnd: null, stream: null })
}

const NONE: Channel[] = []

/** the ones followed on this device */
export function useKickChannels() {
  const saved = useKickSaved()
  const load = useCallback(() => readLives(saved), [saved])
  const lives = useAsync(saved.length ? load : null, { everyMs: LIVES_EVERY_MS })
  const all = lives.status === 'ready' ? lives.data : NONE
  // the last answer can still bring one just unfollowed
  const channels = useMemo(() => all.filter((c) => saved.some((s) => kickLogin(s.slug) === c.login)), [all, saved])
  return { channels, isLoading: saved.length > 0 && lives.status === 'loading', hasFailed: saved.length > 0 && lives.status === 'error' }
}
