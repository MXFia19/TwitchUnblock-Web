// Las mismas direcciones que siempre tuvo el sitio (y que Twitch): `/xqc`,
// `/directory`, `/directory/category/just-chatting`. Lo que esta interfaz aún
// no tiene (VODs, clips, multi…) lo manda index.html a classic.html.
import { useSyncExternalStore } from 'react'

export type Route =
  | { page: 'home' }
  | { page: 'following' }
  | { page: 'explore' }
  | { page: 'category'; slug: string }
  | { page: 'channel'; login: string }

export const PATHS = {
  home: '/',
  following: '/directory/following',
  explore: '/directory',
  category: (slug: string) => `/directory/category/${encodeURIComponent(slug)}`,
  channel: (login: string) => `/${login}`,
}

/** Páginas aparte del sitio: nunca son el nombre de un canal. */
const OTHER_PAGES = ['apps', 'stats', 'dashboard', 'move', 'classic', 'videos', 'clip']

/** null: la dirección no es de esta interfaz y se carga como página aparte. */
export function routeOf(url: URL): Route | null {
  const channel = url.searchParams.get('channel')
  if (channel && /^[a-z0-9_]{1,25}$/i.test(channel)) return { page: 'channel', login: channel.toLowerCase() }
  if (['id', 'vod', 'clip', 'multi', 'update', 'install', 'tv'].some((k) => url.searchParams.has(k))) return null
  const [a = '', b = '', c = ''] = url.pathname.split('/').filter(Boolean)
  const first = a.toLowerCase()
  if (!first || first === 'discover' || first === 'discovery') return { page: 'home' }
  if (first === 'following') return { page: 'following' }
  if (first === 'directory') {
    if ((b === 'category' || b === 'game') && c) return { page: 'category', slug: decodeURIComponent(c).toLowerCase() }
    return { page: b === 'following' ? 'following' : 'explore' }
  }
  if (b || OTHER_PAGES.includes(first) || !/^[a-z0-9_]{1,25}$/.test(first)) return null
  return { page: 'channel', login: first }
}

const listeners = new Set<() => void>()
const notify = () => { for (const fn of listeners) fn() }
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const useHref = () => useSyncExternalStore(subscribe, () => location.pathname + location.search)

/** Abre una dirección sin recargar, o como página aparte si no es nuestra. */
export function navigate(href: string) {
  const url = new URL(href, location.origin)
  if (url.origin !== location.origin || !routeOf(url)) return location.assign(url)
  if (url.pathname + url.search === location.pathname + location.search) return
  history.pushState(null, '', url.pathname + url.search)
  notify()
}

/** Una vez al arrancar: los enlaces normales (`<a href>`) navegan sin recargar. */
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
