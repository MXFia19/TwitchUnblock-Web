// Kick's public data, asked from the browser and without an account
import { useCallback, useMemo } from 'react'
import type { About, Category, Channel, ChannelHit, Page, Stream, StreamSort } from './engine'
import { englishName } from './lib/format'
import { useAsync } from './lib/useAsync'
import { useKickSaved, type KickSaved } from './lists'
import { askOnce } from './lib/keep'
import { useKickOn } from './site'
import { noteLive } from './twitch-lists'

const KICK = 'https://kick.com'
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
  const res = await fetch(`${KICK}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: 'omit' })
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
  categories: { name: string; slug: string }[]; tags: string[] | null
}
type RawChannel = {
  id: number; user_id: number; slug: string; followers_count: number | string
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
  /** the chat goes by it */
  userId: number
  slug: string
  login: string
  name: string
  avatar: string
  about: About
  badges: { months: number; url: string }[]
  stream: Stream | null
  gameSlug: string
}

function streamOf(c: Pick<KickChannel, 'id' | 'login' | 'name' | 'avatar'>, live: { title: string | null; startedAt: string; viewers: number; game?: string; tags?: string[] | null }): Stream {
  return {
    login: c.login, name: c.name, avatar: c.avatar, title: live.title ?? '', game: live.game ?? '', gameId: '',
    viewers: live.viewers, thumb: thumbOf(c.id), startedAt: isoOf(live.startedAt), tags: live.tags ?? [],
  }
}

/** null: there is no such channel */
export async function getKickChannel(slug: string): Promise<KickChannel | null> {
  const raw = await ask<RawChannel>(`api/v2/channels/${slug}`)
  if (!raw) return null
  const { user, livestream: live } = raw
  const channel = { id: raw.id, slug: raw.slug, login: kickLogin(raw.slug), name: user.username, avatar: user.profile_pic ?? '' }
  const stream = live && streamOf(channel, { title: live.session_title, startedAt: live.start_time, viewers: live.viewer_count, game: live.categories[0]?.name, tags: live.tags })
  noteKick({ ...channel, lastEnd: null, stream })
  return {
    ...channel,
    userId: raw.user_id,
    stream,
    gameSlug: live?.categories[0]?.slug ?? '',
    about: {
      description: user.bio ?? '',
      followers: Number(raw.followers_count) || 0,
      socials: SOCIALS.flatMap(([key, name, base]) => (user[key] ? [{ name, title: '', url: socialUrl(user[key], base) }] : [])),
      panels: [],
    },
    badges: (raw.subscriber_badges ?? []).map((b) => ({ months: b.months, url: b.badge_image.src })).sort((a, b) => b.months - a.months),
  }
}

const PER_PAGE = 32

type RawPage<T> = { data: T[]; next_page_url: string | null }
type RawCard = Omit<RawLive, 'channel_id'> & { language: string; is_mature: boolean; channel: { id: number; slug: string; user: { username: string; profilepic?: string | null } } }

const cardOf = ({ channel: { id, slug, user }, ...live }: RawCard) => streamOf(
  { id, login: kickLogin(slug), name: user.username, avatar: user.profilepic ?? '' },
  { title: live.session_title, startedAt: live.start_time, viewers: live.viewer_count, game: live.categories[0]?.name, tags: live.tags },
)

const noteCards = (streams: Stream[]) => noteLive(streams.map((stream) => ({ login: stream.login, name: stream.name, avatar: stream.avatar, lastEnd: null, stream })))

/** of one category, or of all */
export async function getKickLives(sort: StreamSort, cursor: unknown = null, category = '', language: string | null = null): Promise<Page<Stream>> {
  if (language) return kickLivesIn(language, sort, cursor, category)
  const { cards, next } = await readCards(sort, (cursor as number | null) ?? 1, category)
  const items = cards.map(cardOf)
  noteCards(items)
  return { items, cursor: next }
}

async function readCards(sort: StreamSort, page: number, category: string) {
  const query = new URLSearchParams({ page: `${page}`, limit: `${PER_PAGE}`, sort: sort === 'VIEWER_COUNT_ASC' ? 'asc' : 'desc' })
  if (category) query.set('subcategory', category)
  const found = await ask<RawPage<RawCard>>(`stream/livestreams/en?${query}`)
  return { cards: found?.data ?? [], next: found?.next_page_url ? page + 1 : null }
}

const LANGUAGE_PAGES = 4

// Kick can't be asked for one language, so a few pages are read and the rest left out
async function kickLivesIn(language: string, sort: StreamSort, cursor: unknown, category: string): Promise<Page<Stream>> {
  const from = (cursor as number | null) ?? 1
  const pages = await Promise.all(Array.from({ length: LANGUAGE_PAGES }, (_, i) => readCards(sort, from + i, category)))
  const name = englishName(language)
  const items = pages.flatMap((p) => p.cards).filter((c) => c.language === name).map(cardOf)
  noteCards(items)
  return { items, cursor: pages.every((p) => p.next) ? from + LANGUAGE_PAGES : null }
}

const TOP_PAGES = [1, 2]

/** the most watched, without 18+. `language` in English, its own go first */
export async function getKickTop(language: string): Promise<Stream[]> {
  const pages = await Promise.all(TOP_PAGES.map((page) => ask<RawPage<RawCard>>(`stream/livestreams/en?page=${page}&limit=${PER_PAGE}&sort=desc`)))
  return inOrder(pages.flatMap((p) => p?.data ?? []), language)
}

// the rest go by the same slug as on Twitch
const OWN_SLUGS: Record<string, string> = { music: 'live-music' }

/** the same, of one of Twitch's categories */
export async function getKickTopOf(twitchSlug: string, language: string): Promise<Stream[]> {
  const slug = OWN_SLUGS[twitchSlug] ?? twitchSlug
  const page = await ask<RawPage<RawCard>>(`stream/livestreams/en?page=1&limit=${PER_PAGE}&sort=desc&subcategory=${encodeURIComponent(slug)}`)
  // a category Kick lacks answers with any live
  return inOrder((page?.data ?? []).filter((c) => c.categories.some((x) => x.slug === slug)), language)
}

function inOrder(all: RawCard[], language: string) {
  const cards = all.filter((c) => !c.is_mature)
  const isTheirs = (c: RawCard) => c.language === language
  const streams = [...cards.filter(isTheirs), ...cards.filter((c) => !isTheirs(c))].map(cardOf)
  noteCards(streams)
  return streams
}

type RawCategory = { id: number; name: string; slug: string; viewers: number; banner: { responsive?: string; srcset?: string } | null }

const COVER_WIDTH = 280

// "https://… 408w, https://… 341w", the largest first
function coverOf(banner: RawCategory['banner']) {
  const sizes = (banner?.responsive ?? banner?.srcset ?? '').split(', ').map((s) => s.split(' '))
  return (sizes.findLast(([, width]) => parseInt(width) >= COVER_WIDTH) ?? sizes[0])[0]
}

const categoryOf = (c: RawCategory): Category => ({ id: kickLogin(`${c.id}`), name: c.name, slug: c.slug, box: coverOf(c.banner), viewers: c.viewers })

export async function getKickCategories(cursor: unknown = null): Promise<Page<Category>> {
  const page = (cursor as number | null) ?? 1
  const found = await ask<RawPage<RawCategory>>(`api/v1/subcategories?limit=${PER_PAGE}&page=${page}`)
  return { items: (found?.data ?? []).map(categoryOf), cursor: found?.next_page_url ? page + 1 : null }
}

export async function getKickCategory(slug: string): Promise<Category | null> {
  const found = await ask<RawCategory>(`api/v1/subcategories/${encodeURIComponent(slug)}`)
  return found && categoryOf(found)
}

/** the search does not say how many are watching */
export type KickHit = ChannelHit & { isLive: boolean }

type RawFound = { channels?: { slug: string; isLive?: boolean; user: { username: string; profilePic?: string | null } }[]; categories?: RawCategory[] }

// channels and categories come in the same answer
const search = (q: string) => askOnce(`kick:search:${q}`, () => ask<RawFound>(`api/search?searched_word=${encodeURIComponent(q)}`))

export const searchKickCategories = async (q: string) => ((await search(q))?.categories ?? []).map((c) => ({ ...categoryOf(c), viewers: c.viewers || null }))

export async function searchKick(q: string): Promise<KickHit[]> {
  const found = await search(q)
  return (found?.channels ?? []).slice(0, MAX_HITS)
    .map((c) => ({ login: kickLogin(c.slug), name: c.user.username, avatar: c.user.profilePic ?? '', viewers: null, isLive: Boolean(c.isLive) }))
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
    const live = (await ask<RawLiveOnly>(`api/v2/channels/${slug}/livestream`))?.data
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
const NOT_SAVED: KickSaved[] = []

/** the ones followed on this device */
export function useKickChannels() {
  const followed = useKickSaved()
  const saved = useKickOn() ? followed : NOT_SAVED
  const load = useCallback(() => readLives(saved), [saved])
  const lives = useAsync(saved.length ? load : null, { everyMs: LIVES_EVERY_MS })
  const all = lives.status === 'ready' ? lives.data : NONE
  // the last answer can still bring one just unfollowed
  const channels = useMemo(() => all.filter((c) => saved.some((s) => kickLogin(s.slug) === c.login)), [all, saved])
  return { channels, isLoading: saved.length > 0 && lives.status === 'loading', hasFailed: saved.length > 0 && lives.status === 'error' }
}
