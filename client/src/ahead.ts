// asks Twitch for a page while the pointer is still on its link
import * as api from '../../public/assets/js/api.js'
import { loadHls } from '../../public/assets/js/player.js'
import { storedSources } from '../../public/assets/js/sources.js'
import {
  getCategoryBySlug, getCategoryStreams, getChannelInfo, getClips, getHighlights, getVideos,
  type StreamSort,
} from './engine'
import { askOnce as get } from './lib/keep'
import { liveLanguage } from './lib/languages'
import { categoryLivesKey, LIVES, livesKey } from './lib/lives'
import { LISTS } from './lib/useTopCategories'
import { routeOf, siteOf, type Route } from './router'
import { shownSites } from './site'

const STAY_MS = 70

// the same names the pages use
async function askFor(route: Route): Promise<unknown> {
  if (siteOf(route) === 'kick') return
  switch (route.page) {
    case 'channel':
      openSource()
      return get(`info:${route.login}`, () => getChannelInfo(route.login))
    case 'explore': {
      const shown = shownSites()
      const site = shown === 'all' ? route.site : shown
      if (site === 'kick') return
      if (route.tab === 'live') {
        const sort = route.sort as StreamSort
        const language = liveLanguage()
        return get(livesKey(site, sort, language), () => LIVES[site](sort, null, language))
      }
      const [key, load] = Object.entries(LISTS[site])[0]
      return route.sort === 'VIEWER_COUNT' && get(key, () => load(null))
    }
    case 'category': {
      const category = await get(`category:${route.slug}`, () => getCategoryBySlug(route.slug))
      const language = liveLanguage()
      return category && get(categoryLivesKey(route.slug, language), () => getCategoryStreams(category.id, null, language))
    }
    case 'clips': return get(`clips:${route.login}:${route.range}`, () => getClips(route.login, route.range, null))
    case 'videos': {
      const { login, filter } = route
      if (filter === 'highlights') return get(`highlights:${login}`, () => getHighlights(login))
      if (filter === 'archives') return get(`archives:${login}`, () => getVideos(login, null))
    }
  }
}

// Chrome closes an unused connection after 10 s
const OPEN_MS = 10_000
let openedAt = 0

/** only the connection to the first live source: nothing is asked */
function openSource() {
  if (Date.now() - openedAt < OPEN_MS) return
  openedAt = Date.now()
  const [first] = api.liveSourceOrder() as string[]
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.crossOrigin = 'anonymous'
  link.href = (storedSources().list as { id: string; url?: string }[]).find((s) => s.id === first)?.url ?? api.API_URL
  document.head.append(link)
  setTimeout(() => link.remove(), OPEN_MS)
}

const linkAt = ({ target }: Event) => (target instanceof Element ? target.closest<HTMLAnchorElement>('a[href]') : null)

function warm(link: HTMLAnchorElement) {
  if (link.origin !== location.origin || link.href === location.href) return
  const route = routeOf(new URL(link.href))
  if (route) askFor(route).catch(() => {})
}

export function startAhead() {
  let timer = 0
  let over: HTMLAnchorElement | null = null
  document.addEventListener('pointerover', (e) => {
    const link = linkAt(e)
    if (e.pointerType !== 'mouse' || link === over) return
    clearTimeout(timer)
    over = link
    if (link) timer = window.setTimeout(() => warm(link), STAY_MS)
  }, { passive: true })
  document.addEventListener('pointerdown', (e) => {
    const link = linkAt(e)
    if (link) warm(link)
  }, { passive: true })
  // the first video does not wait for its player
  addEventListener('load', () => { setTimeout(() => void loadHls(), 1000) }, { once: true })
}
