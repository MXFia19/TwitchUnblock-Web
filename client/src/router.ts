// the site's own urls, same as Twitch's
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { CLIP_RANGES, isUnlisted, twitchTime, type ClipRange, type StreamSort } from './engine'

/** in Twitch's words, but by name */
export type Sort = StreamSort | 'NAME'
/** the first one is the default. Twitch only orders categories by viewers */
export const EXPLORE_SORTS = {
  categories: ['VIEWER_COUNT', 'NAME'],
  live: ['VIEWER_COUNT', 'RECENT', 'VIEWER_COUNT_ASC'],
} as const satisfies Record<string, readonly Sort[]>
export type ExploreRoute = { page: 'explore'; tab: keyof typeof EXPLORE_SORTS; sort: Sort }

export type Route =
  | { page: 'home' }
  | { page: 'following' }
  | ExploreRoute
  /** logins and v:<video>~<seconds>. none: the ones saved on this device */
  | { page: 'multi'; videos: string[] }
  | { page: 'category'; slug: string }
  | { page: 'channel'; login: string }
  | { page: 'videos'; login: string; filter: VideoFilter }
  | { page: 'schedule'; login: string }
  | { page: 'clips'; login: string; range: ClipRange }
  /** `login` is '' in short links */
  | { page: 'clip'; slug: string; login: string }
  /** `at`: seconds, from ?t=1h2m3s. `login` is only known for unlisted videos.
   *  `collection`: the one it plays from, or '' */
  | { page: 'video'; id: string; login: string; at: number | null; collection: string }

const VIDEO_FILTERS = ['archives', 'highlights', 'collections'] as const
export type VideoFilter = (typeof VIDEO_FILTERS)[number]

const sortQuery = (sort: Sort = 'VIEWER_COUNT') => (sort === 'VIEWER_COUNT' ? '' : `?sort=${sort}`)

export const PATHS = {
  home: '/',
  following: '/directory/following',
  explore: '/directory',
  categories: (sort?: Sort) => `/directory${sortQuery(sort)}`,
  live: (sort?: Sort) => `/directory/all${sortQuery(sort)}`,
  multi: (videos: string[] = []) => `/?multi=${videos.join(',')}`,
  category: (slug: string) => `/directory/category/${encodeURIComponent(slug)}`,
  channel: (login: string) => `/${login}`,
  videos: (login: string, filter: VideoFilter = 'archives') => `/${login}/videos${filter === 'archives' ? '' : `?filter=${filter}`}`,
  video: (id: string, login: string, at = 0) => (isUnlisted(id) ? `/${login}/videos/${id}` : `/videos/${id}`) + (at ? `?t=${Math.floor(at)}s` : ''),
  schedule: (login: string) => `/${login}/schedule`,
  /** ?collection= is Twitch's own */
  inCollection: (id: string, collection: string) => `/videos/${id}?collection=${collection}`,
  clips: (login: string, range: ClipRange = '7d') => `/${login}/clips${range === '7d' ? '' : `?range=${range}`}`,
  clip: (slug: string, login = '') => `${login && `/${login}`}/clip/${slug}`,
}

/** site pages, never a channel name */
const OTHER_PAGES = ['apps', 'stats', 'dashboard', 'move', 'videos', 'clip']

const VIDEO_ID = /^\d{6,}$/
const UNLISTED_ID = /^\d+-\d+$/
const COLLECTION_ID = /^[\w-]{6,40}$/
const CLIP_SLUG = /^[\w-]{3,100}$/

const clipRoute = (slug: string, login = ''): Route | null => (CLIP_SLUG.test(slug) ? { page: 'clip', slug, login } : null)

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
  const [a = '', b = '', c = ''] = url.pathname.split('/').filter(Boolean)
  const first = a.toLowerCase()
  if (first === 'videos') return VIDEO_ID.test(b) ? { page: 'video', id: b, login: '', at, collection } : null
  if (first === 'clip') return clipRoute(b)
  if (!first || first === 'discover' || first === 'discovery') return { page: 'home' }
  if (first === 'following') return { page: 'following' }
  if (first === 'directory') {
    if ((b === 'category' || b === 'game') && c) return { page: 'category', slug: decoded(c).toLowerCase() }
    if (b === 'following') return { page: 'following' }
    const tab = b === 'all' ? 'live' : 'categories'
    const asked = url.searchParams.get('sort')
    return { page: 'explore', tab, sort: EXPLORE_SORTS[tab].find((s) => s === asked) ?? 'VIEWER_COUNT' }
  }
  if (OTHER_PAGES.includes(first) || !/^[a-z0-9_]{1,25}$/.test(first)) return null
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

const listeners = new Set<() => void>()
const draw = () => { for (const fn of listeners) fn() }

/** what looks the same on screen counts as one page */
const LAYOUTS: Partial<Record<Route['page'], string>> = { channel: 'watch', video: 'recording', clip: 'recording', videos: 'channel', clips: 'channel', schedule: 'channel' }
const here = () => LAYOUTS[routeOf(new URL(location.href))?.page ?? 'home'] ?? ''
let shown = here()
let running: ViewTransition | null = null

/** between a channel's pages, its photo and name travel to their new place. from one stream to
 *  another, the page slides (transitions.css) */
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
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const useHref = () => useSyncExternalStore(subscribe, () => location.pathname + location.search)

/** without a reload when the page is ours */
export function navigate(href: string) {
  const url = new URL(href, location.origin)
  if (url.origin !== location.origin || !routeOf(url)) return location.assign(url)
  if (url.pathname + url.search === location.pathname + location.search) return
  history.pushState(null, '', url.pathname + url.search)
  notify()
}

/** the same page under another address */
export function replaceUrl(href: string) {
  history.replaceState(history.state, '', href)
  notify()
}

/** plain links navigate without a reload */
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
