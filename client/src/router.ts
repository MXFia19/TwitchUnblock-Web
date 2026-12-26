// same urls as Twitch's
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { CLIP_RANGES, isUnlisted, twitchTime, type ClipRange, type StreamSort } from './engine'
import type { AnySite, Site } from './site'

export type Sort = StreamSort | 'NAME'
/** the first one is the default. Twitch only orders categories by viewers */
export const EXPLORE_SORTS = {
  categories: ['VIEWER_COUNT', 'NAME'],
  live: ['VIEWER_COUNT', 'RECENT', 'VIEWER_COUNT_ASC'],
} as const satisfies Record<string, readonly Sort[]>
type ExploreTab = keyof typeof EXPLORE_SORTS
export type ExploreRoute = { page: 'explore'; tab: ExploreTab; sort: Sort; site: AnySite }
/** Kick has no order by start */
export const sortsOf = (tab: ExploreTab, site: AnySite): Sort[] => EXPLORE_SORTS[tab].filter((s) => site === 'twitch' || s !== 'RECENT')

export type Route =
  | { page: 'home' }
  | { page: 'following'; site: AnySite }
  | ExploreRoute
  /** logins and v:<video>~<seconds>. none: the ones saved on this device */
  | { page: 'multi'; videos: string[] }
  | { page: 'category'; slug: string; site: Site }
  | { page: 'channel'; login: string }
  | { page: 'kick'; slug: string }
  | { page: 'videos'; login: string; filter: VideoFilter }
  | { page: 'schedule'; login: string }
  | { page: 'clips'; login: string; range: ClipRange }
  | { page: 'clip'; slug: string; login: string }
  /** `at` in seconds. `login` only for unlisted videos. `collection` can be '' */
  | { page: 'video'; id: string; login: string; at: number | null; collection: string }

/** the ones with a player */
export const WATCH_PAGES: Route['page'][] = ['channel', 'kick', 'video', 'clip', 'multi']

const VIDEO_FILTERS = ['archives', 'highlights', 'collections'] as const
export type VideoFilter = (typeof VIDEO_FILTERS)[number]

function exploreQuery(sort: Sort = 'VIEWER_COUNT', site: AnySite = 'all') {
  const query = new URLSearchParams()
  if (sort !== 'VIEWER_COUNT') query.set('sort', sort)
  if (site !== 'all') query.set('site', site)
  return query.size ? `?${query}` : ''
}

export const PATHS = {
  home: '/',
  following: '/directory/following',
  followingOn: (site: AnySite) => `/directory/following${site === 'all' ? '' : `?site=${site}`}`,
  explore: '/directory',
  categories: (sort?: Sort, site?: AnySite) => `/directory${exploreQuery(sort, site)}`,
  live: (sort?: Sort, site?: AnySite) => `/directory/all${exploreQuery(sort, site)}`,
  multi: (videos: string[] = []) => `/?multi=${videos.join(',')}`,
  category: (slug: string, site: Site = 'twitch') => `/directory/category/${encodeURIComponent(slug)}${site === 'kick' ? '?site=kick' : ''}`,
  channel: (login: string) => `/${login}`,
  videos: (login: string, filter: VideoFilter = 'archives') => `/${login}/videos${filter === 'archives' ? '' : `?filter=${filter}`}`,
  video: (id: string, login: string, at = 0) => (isUnlisted(id) ? `/${login}/videos/${id}` : `/videos/${id}`) + (at ? `?t=${Math.floor(at)}s` : ''),
  schedule: (login: string) => `/${login}/schedule`,
  inCollection: (id: string, collection: string) => `/videos/${id}?collection=${collection}`,
  clips: (login: string, range: ClipRange = '7d') => `/${login}/clips${range === '7d' ? '' : `?range=${range}`}`,
  clip: (slug: string, login = '') => `${login && `/${login}`}/clip/${slug}`,
}

// site pages, never a channel name
const OTHER_PAGES = ['apps', 'stats', 'dashboard', 'move', 'videos', 'clip']

// Twitch has a channel called kick too
const CHANNEL_TABS = ['videos', 'clips', 'clip', 'schedule']

const VIDEO_ID = /^\d{6,}$/
const UNLISTED_ID = /^\d+-\d+$/
const COLLECTION_ID = /^[\w-]{6,40}$/
const CLIP_SLUG = /^[\w-]{3,100}$/
const KICK_SLUG = /^[\w-]{1,60}$/

const clipRoute = (slug: string, login = ''): Route | null => (CLIP_SLUG.test(slug) ? { page: 'clip', slug, login } : null)

const SITES = ['twitch', 'kick'] as const

const decoded = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }

/** null: not ours, load it as a separate page */
export function routeOf(url: URL): Route | null {
  const multi = url.searchParams.get('multi')
  if (multi !== null) return { page: 'multi', videos: multi.split(',').filter(Boolean) }
  const channel = url.searchParams.get('channel')
  if (channel && /^[a-z0-9_]{1,25}$/i.test(channel)) return { page: 'channel', login: channel.toLowerCase() }
  const clip = url.searchParams.get('clip')
  if (clip !== null) return clipRoute(clip)
  const at = twitchTime(url.searchParams.get('t'))
  const list = url.searchParams.get('collection') ?? ''
  const collection = COLLECTION_ID.test(list) ? list : ''
  const query = url.searchParams.get('id') ?? url.searchParams.get('vod')
  if (query !== null) return VIDEO_ID.test(query) ? { page: 'video', id: query, login: '', at, collection } : null
  const askedSite = SITES.find((s) => s === url.searchParams.get('site'))
  const [a = '', b = '', c = ''] = url.pathname.split('/').filter(Boolean)
  const first = a.toLowerCase()
  if (first === 'videos') return VIDEO_ID.test(b) ? { page: 'video', id: b, login: '', at, collection } : null
  if (first === 'clip') return clipRoute(b)
  if (!first || first === 'discover' || first === 'discovery') return { page: 'home' }
  if (first === 'following') return { page: 'following', site: askedSite ?? 'all' }
  if (first === 'directory') {
    if ((b === 'category' || b === 'game') && c) return { page: 'category', slug: decoded(c).toLowerCase(), site: askedSite ?? 'twitch' }
    if (b === 'following') return { page: 'following', site: askedSite ?? 'all' }
    const tab = b === 'all' ? 'live' : 'categories'
    const site = askedSite ?? 'all'
    const asked = url.searchParams.get('sort')
    return { page: 'explore', tab, site, sort: sortsOf(tab, site).find((s) => s === asked) ?? 'VIEWER_COUNT' }
  }
  if (OTHER_PAGES.includes(first) || !/^[a-z0-9_]{1,25}$/.test(first)) return null
  if (first === 'kick' && KICK_SLUG.test(b) && !CHANNEL_TABS.includes(b.toLowerCase())) return { page: 'kick', slug: b.toLowerCase() }
  if (b.toLowerCase() === 'videos') {
    if (c) return VIDEO_ID.test(c) || UNLISTED_ID.test(c) ? { page: 'video', id: c, login: first, at, collection } : null
    const asked = url.searchParams.get('filter')
    return { page: 'videos', login: first, filter: VIDEO_FILTERS.find((f) => f === asked) ?? 'archives' }
  }
  if (b.toLowerCase() === 'clip') return clipRoute(c, first)
  if (b.toLowerCase() === 'clips' && !c) {
    const range = url.searchParams.get('range') ?? ''
    return { page: 'clips', login: first, range: Object.hasOwn(CLIP_RANGES, range) ? (range as ClipRange) : '7d' }
  }
  if (b.toLowerCase() === 'schedule' && !c) return { page: 'schedule', login: first }
  return { page: 'channel', login: first }
}

/** whose colors the page wears */
export function siteOf(route: Route | null): Site {
  if (route?.page === 'kick') return 'kick'
  return route && 'site' in route && route.site === 'kick' ? 'kick' : 'twitch'
}

const listeners = new Set<() => void>()
const draw = () => { for (const fn of listeners) fn() }

const LAYOUTS: Partial<Record<Route['page'], string>> = { channel: 'watch', kick: 'watch', video: 'recording', clip: 'recording', videos: 'channel', clips: 'channel', schedule: 'channel' }
const here = () => LAYOUTS[routeOf(new URL(location.href))?.page ?? 'home'] ?? ''
let shown = here()
let running: ViewTransition | null = null

function notify() {
  const from = shown
  shown = here()
  const isWithinChannel = from !== shown && Boolean(from && shown)
  const isNextStream = from === 'watch' && shown === 'watch'
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!(isWithinChannel || isNextStream) || isStill || document.hidden || !document.startViewTransition) return draw()
  const root = document.documentElement
  root.setAttribute('data-channel-move', isNextStream ? 'next' : 'within')
  const move = document.startViewTransition(() => flushSync(draw))
  running = move
  // rejects when another one interrupts it
  move.ready.catch(() => {})
  void move.finished.finally(() => { if (running === move) root.removeAttribute('data-channel-move') })
}
export const subscribeRoute = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const useHref = () => useSyncExternalStore(subscribeRoute, () => location.pathname + location.search)

export function navigate(href: string) {
  const url = new URL(href, location.origin)
  if (url.origin !== location.origin || !routeOf(url)) return location.assign(url)
  if (url.pathname + url.search === location.pathname + location.search) return
  history.pushState(null, '', url.pathname + url.search)
  notify()
}

export function replaceUrl(href: string) {
  history.replaceState(history.state, '', href)
  notify()
}

export function startRouter() {
  window.addEventListener('popstate', notify)
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return
    if (!routeOf(new URL(link.href))) return
    e.preventDefault()
    navigate(link.href)
  })
}
