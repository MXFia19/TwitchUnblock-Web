// Puente con el motor de TwitchUnblock-Web (../public/assets/js). La UI nueva
// solo habla con este archivo: si el motor cambia una firma, se arregla aquí.
import * as api from '../../public/assets/js/api.js'
import { startChannelPreview, stopChannelPreview } from '../../public/assets/js/chanpreview.js'
import { initLang } from '../../public/assets/js/i18n.js'
import { store as rawStore } from '../../public/assets/js/store.js'

export type Stream = {
  login: string
  name: string
  avatar: string
  title: string
  game: string
  gameId: string
  viewers: number
  thumb: string
  startedAt: string | null
  tags: string[]
}

export type Channel = {
  login: string
  name: string
  avatar: string
  lastEnd: string | null
  stream: Stream | null
}

export type Category = {
  id: string
  name: string
  slug: string
  box: string
  viewers: number | null
}

type Store = {
  prefs: { localFollows?: string[] } & Record<string, unknown>
  savePrefs: () => void
  /** Token de Twitch guardado en localStorage ('twitch_token'); lo usan las
   *  llamadas a Helix del motor. */
  token: string | null
}
const store = rawStore as unknown as Store

// Antes del primer render: el idioma elegido, o el del dispositivo.
initLang(store.prefs.lang as string)

const NONE: string[] = []
export const followedLogins = (): string[] => store.prefs.localFollows ?? NONE

const followListeners = new Set<() => void>()
export function subscribeFollows(fn: () => void) {
  followListeners.add(fn)
  return () => { followListeners.delete(fn) }
}

/** Seguir sin cuenta, en este dispositivo (como toggleLocalFollow de main.js). */
export function toggleFollow(login: string) {
  const list = followedLogins()
  store.prefs.localFollows = list.includes(login) ? list.filter((l) => l !== login) : [login, ...list].slice(0, 300)
  store.savePrefs()
  for (const fn of followListeners) fn()
}

/** Canales seguidos con su directo (si lo hay), foto y fin del último directo. */
export const getChannels = (logins: string[]) => api.getChannelsByLogins(logins) as Promise<Channel[]>

/** Directos más vistos, por idioma ('es', 'en'…). */
export async function getTopStreams(language: string | null): Promise<Stream[]> {
  const page = (await api.getTopStreams(language)) as { items?: Stream[] }
  return page.items ?? []
}

/** Categorías más vistas, 40 por página. `cursor` (opaco, del motor) pide la
 *  siguiente; null cuando ya no hay más. */
export async function getTopCategories(cursor: unknown = null): Promise<Page<Category>> {
  const page = (await api.getTopCategories(cursor as null)) as { items?: Category[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

// ── Directo ────────────────────────────────────────────────────────────────

export type LiveInfo = {
  id: string
  login: string
  name: string
  avatar: string
  stream: { title: string; viewers: number; startedAt: string; game: string } | null
}

/** Datos del canal para la cabecera del directo (null si no existe). */
export async function getChannelInfo(login: string): Promise<LiveInfo | null> {
  type Raw = {
    id: string; login: string; displayName: string; profileImageURL: string
    stream: { title: string; viewersCount: number; createdAt: string; game: { displayName: string } | null } | null
  }
  const u = (await api.getChannelInfo(login)) as Raw | null
  if (!u) return null
  const s = u.stream
  return {
    id: u.id,
    login: u.login,
    name: u.displayName || u.login,
    avatar: u.profileImageURL,
    stream: s ? { title: s.title, viewers: s.viewersCount, startedAt: s.createdAt, game: s.game?.displayName ?? '' } : null,
  }
}

export type About = {
  description: string
  followers: number | null
  socials: { name: string; title: string; url: string }[]
  panels: { id: string; title: string | null; imageURL: string | null; linkURL: string | null; description: string | null }[]
}

/** bio, followers, social links and panels, as listed under Twitch's own player */
export const getChannelAbout = (login: string) => api.getChannelAbout(login) as Promise<About | null>

export type LiveLinks = { links: Record<string, string>; variants?: Record<string, unknown>; source?: string; error?: string }

/** Enlaces de reproducción del directo: el Worker prueba las fuentes en orden. */
export const getLive = (login: string) => api.getLive(login) as Promise<LiveLinks>

/** Directo sin sonido dentro de una caja con <video> (y `.hero-sound`,
 *  opcional). Solo hay uno a la vez: empezar otro detiene el anterior. */
export const startPreview = (box: HTMLElement | null, login: string) => startChannelPreview(box, login)
export const stopPreview = () => stopChannelPreview()

/** Opciones que necesita el Player del motor (las que no usamos van vacías). */
export const playerPrefs = () => ({ prefs: store.prefs, savePrefs: () => store.savePrefs() })

/** Relay de video que no responde (p. ej. rechaza este origen por CORS):
 *  lo marca caído y devuelve enlaces que pasan por otro lado, como hace
 *  switchWorker en main.js. null si no hay alternativa. */
export function linksAvoiding(base: string, links: Record<string, string>): Record<string, string> | null {
  if (base === api.RELAY_BASE && api.markWorkerDown(base)) return api.withoutRelay(links) as Record<string, string>
  if (base === api.SOFIA_BASE && api.markWorkerDown(base)) return api.withoutSofia(links) as Record<string, string>
  return null
}

// ── Cuenta de Twitch ───────────────────────────────────────────────────────

export type TokenCheck = { userId: string | null; login: string | null; scopes: string[]; offline?: boolean }

export type LoginOptions = { chooseAccount?: boolean; mod?: boolean }

/** Dirección de inicio de sesión de Twitch; guarda el `state` que se verifica al volver. */
export const loginUrl = (opts?: LoginOptions) => api.loginUrl(opts) as string

/** Como main.js: con permisos de moderación, el próximo inicio los vuelve a pedir. */
export function rememberModTools(scopes: string[]) {
  if (!api.hasModScopes(scopes)) return
  try { localStorage.setItem(api.MOD_TOOLS_KEY, '1') } catch { /* sin almacenamiento */ }
}

/** Como logout() de main.js: el próximo inicio pasa por la pantalla de Twitch
 *  (si no, reconecta en silencio la cuenta anterior) y olvida la moderación. */
export function markSignedOut() {
  try {
    localStorage.setItem(api.FORCE_VERIFY_KEY, '1')
    localStorage.removeItem(api.MOD_TOOLS_KEY)
  } catch { /* sin almacenamiento */ }
}

/** Pregunta a Twitch de quién es el token: null si lo rechaza, `offline` si no responde. */
export const validateToken = (token: string) => api.validateToken(token) as Promise<TokenCheck | null>

export const storedToken = () => store.token
export function setStoredToken(token: string | null) {
  store.token = token
}

/** Canales que la cuenta sigue en Twitch (Helix, hasta 1000). */
export const getAccountFollows = (userId: string) => api.getFollowedLogins(userId) as Promise<string[]>

/** Foto de perfil de una cuenta (50 px). */
export async function getAvatar(login: string): Promise<string | null> {
  const map = (await api.getAvatars([login])) as Record<string, string>
  return map[login] ?? null
}

/** Invalida el token en Twitch (no solo lo olvida aquí). */
export function revokeToken(token: string) {
  return fetch('https://id.twitch.tv/oauth2/revoke', {
    method: 'POST',
    body: new URLSearchParams({ client_id: api.HELIX_CLIENT_ID, token }),
  }).catch(() => {})
}

// ── Búsqueda y directorio ─────────────────────────────────────────────────

export type Page<T> = { items: T[]; cursor: unknown }

export type ChannelHit = { login: string; name: string; avatar: string; viewers: number | null }

type RawUser = { login: string; displayName?: string; profileImageURL?: string; stream?: { viewersCount?: number } | null }

/** Hasta 6 canales cuyo nombre se parece a `q` (GQL público, sin cuenta). */
export async function searchChannels(q: string): Promise<ChannelHit[]> {
  const users = (await api.searchChannels(q)) as RawUser[]
  return users.map((u) => ({
    login: u.login,
    name: u.displayName || u.login,
    avatar: u.profileImageURL ?? '',
    viewers: u.stream ? u.stream.viewersCount ?? 0 : null,
  }))
}

/** Hasta 30 categorías cuyo nombre se parece a `q`. */
export const searchCategories = (q: string) => api.searchCategories(q) as Promise<Category[]>

/** Categoría por su nombre de dirección («just-chatting»), o null. */
export const getCategoryBySlug = (slug: string) => api.getCategoryBySlug(slug) as Promise<Category | null>

/** Directos de una categoría, 30 por página. */
export async function getCategoryStreams(id: string, cursor: unknown = null): Promise<Page<Stream>> {
  const page = (await api.getCategoryStreams(id, cursor as null)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}
