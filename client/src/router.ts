// Las mismas direcciones que siempre tuvo el sitio (y que Twitch): `/xqc`,
// `/directory`, `/directory/category/just-chatting`. Lo que esta interfaz aún
// no tiene (VODs, clips, multi…) lo manda index.html a classic.html.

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
