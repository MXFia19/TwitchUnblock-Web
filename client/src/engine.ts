// bridge to the engine (../public/assets/js). the ui only talks to this file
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
  /** saved in localStorage, used by the engine's Helix calls */
  token: string | null
}
const store = rawStore as unknown as Store

// before the first render: the chosen language, or the device's
initLang(store.prefs.lang as string)

const NONE: string[] = []
export const followedLogins = (): string[] => store.prefs.localFollows ?? NONE

const followListeners = new Set<() => void>()
export function subscribeFollows(fn: () => void) {
  followListeners.add(fn)
  return () => { followListeners.delete(fn) }
}

/** follows without an account, on this device */
export function toggleFollow(login: string) {
  const list = followedLogins()
  store.prefs.localFollows = list.includes(login) ? list.filter((l) => l !== login) : [login, ...list].slice(0, 300)
  store.savePrefs()
  for (const fn of followListeners) fn()
}

/** channels with their stream, photo and last stream end */
export const getChannels = (logins: string[]) => api.getChannelsByLogins(logins) as Promise<Channel[]>

/** most watched streams in a language ('es', 'en'…) */
export async function getTopStreams(language: string | null): Promise<Stream[]> {
  const page = (await api.getTopStreams(language)) as { items?: Stream[] }
  return page.items ?? []
}

/** 40 per page. the engine's opaque cursor asks for the next, null at the end */
export async function getTopCategories(cursor: unknown = null): Promise<Page<Category>> {
  const page = (await api.getTopCategories(cursor as null)) as { items?: Category[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

// ── stream ──

export type LiveInfo = {
  id: string
  login: string
  name: string
  avatar: string
  stream: { title: string; viewers: number; startedAt: string; game: string } | null
}

/** null when the channel does not exist */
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
  panels: (TextPanel | ExtensionPanel)[]
}

export type TextPanel = {
  type: 'DEFAULT'; id: string; title: string | null; imageURL: string | null; linkURL: string | null; description: string | null
}

export type ExtensionPanel = { type: 'EXTENSION'; id: string; name: string; summary: string; icon: string; url: string }

/** bio, followers, social links and panels, as listed under Twitch's own player */
export async function getChannelAbout(login: string): Promise<About | null> {
  type Raw = Omit<About, 'panels'> & { panels: TextPanel[] }
  const [about, extensions] = await Promise.all([
    api.getChannelAbout(login) as Promise<Raw | null>,
    getExtensionPanels(login).catch(() => null),
  ])
  if (!about || !extensions) return about
  const texts = new Map(about.panels.map((p) => [p.id, p]))
  return { ...about, panels: extensions.order.flatMap((id) => texts.get(id) ?? extensions.panels.get(id) ?? []) }
}

/** the engine only reads text panels. this adds the extensions, and the order of both */
async function getExtensionPanels(login: string) {
  type Raw = {
    panels: { id: string; slotID?: string }[] | null
    channel: { selfInstalledExtensions: { installation: {
      activationConfig: { slot: string; anchor: string; state: string }
      extension: { name: string; clientID: string; summary: string; iconURLs: { square100: string | null } | null }
    } }[] | null } | null
  }
  const data = (await api.gql(`query($l: String!) { user(login: $l) {
    panels { id ... on ExtensionPanel { slotID } }
    channel { selfInstalledExtensions { installation {
      activationConfig { slot anchor state }
      extension { name clientID summary iconURLs { square100 } }
    } } }
  } }`, { l: login })) as { user: Raw | null } | null
  if (!data?.user?.panels) return null
  const active = new Map((data.user.channel?.selfInstalledExtensions ?? [])
    .filter(({ installation: i }) => i.activationConfig?.anchor === 'PANEL' && i.activationConfig.state === 'ACTIVE')
    .map(({ installation: i }) => [i.activationConfig.slot, i.extension]))
  const panels = new Map<string, ExtensionPanel>()
  for (const { id, slotID } of data.user.panels) {
    const e = slotID ? active.get(slotID) : undefined
    if (e) panels.set(id, { type: 'EXTENSION', id, name: e.name, summary: e.summary, icon: e.iconURLs?.square100 ?? '', url: `https://www.twitch.tv/popout/${login}/extensions/${e.clientID}/panel` })
  }
  return { order: data.user.panels.map((p) => p.id), panels }
}

export type LiveLinks = { links: Record<string, string>; variants?: Record<string, unknown>; source?: string; error?: string }

/** the worker tries each source in order */
export const getLive = (login: string) => api.getLive(login) as Promise<LiveLinks>

/** muted stream inside a box with a <video>. only one plays at a time */
export const startPreview = (box: HTMLElement | null, login: string) => startChannelPreview(box, login)
export const stopPreview = () => stopChannelPreview()

export const playerPrefs = () => ({ prefs: store.prefs, savePrefs: () => store.savePrefs() })

/** marks a dead relay and returns links that avoid it, or null */
export function linksAvoiding(base: string, links: Record<string, string>): Record<string, string> | null {
  if (base === api.RELAY_BASE && api.markWorkerDown(base)) return api.withoutRelay(links) as Record<string, string>
  if (base === api.SOFIA_BASE && api.markWorkerDown(base)) return api.withoutSofia(links) as Record<string, string>
  return null
}

// ── twitch account ──

export type TokenCheck = { userId: string | null; login: string | null; scopes: string[]; offline?: boolean }

export type LoginOptions = { chooseAccount?: boolean; mod?: boolean }

/** stores the `state` checked on return */
export const loginUrl = (opts?: LoginOptions) => api.loginUrl(opts) as string

/** moderators are asked for their permissions again next time */
export function rememberModTools(scopes: string[]) {
  if (!api.hasModScopes(scopes)) return
  try { localStorage.setItem(api.MOD_TOOLS_KEY, '1') } catch { /* no storage */ }
}

/** next sign-in goes through Twitch's screen, or it would silently reconnect */
export function markSignedOut() {
  try {
    localStorage.setItem(api.FORCE_VERIFY_KEY, '1')
    localStorage.removeItem(api.MOD_TOOLS_KEY)
  } catch { /* no storage */ }
}

/** null when Twitch rejects the token, `offline` when it does not answer */
export const validateToken = (token: string) => api.validateToken(token) as Promise<TokenCheck | null>

export const storedToken = () => store.token
export function setStoredToken(token: string | null) {
  store.token = token
}

/** up to 1000 */
export const getAccountFollows = (userId: string) => api.getFollowedLogins(userId) as Promise<string[]>

export async function getAvatar(login: string): Promise<string | null> {
  const map = (await api.getAvatars([login])) as Record<string, string>
  return map[login] ?? null
}

/** revokes it on Twitch, not just here */
export function revokeToken(token: string) {
  return fetch('https://id.twitch.tv/oauth2/revoke', {
    method: 'POST',
    body: new URLSearchParams({ client_id: api.HELIX_CLIENT_ID, token }),
  }).catch(() => {})
}

// ── search and directory ──

export type Page<T> = { items: T[]; cursor: unknown }

export type ChannelHit = { login: string; name: string; avatar: string; viewers: number | null }

type RawUser = { login: string; displayName?: string; profileImageURL?: string; stream?: { viewersCount?: number } | null }

/** up to 6, no account needed */
export async function searchChannels(q: string): Promise<ChannelHit[]> {
  const users = (await api.searchChannels(q)) as RawUser[]
  return users.map((u) => ({
    login: u.login,
    name: u.displayName || u.login,
    avatar: u.profileImageURL ?? '',
    viewers: u.stream ? u.stream.viewersCount ?? 0 : null,
  }))
}

/** up to 30 */
export const searchCategories = (q: string) => api.searchCategories(q) as Promise<Category[]>

/** by url name ('just-chatting') */
export const getCategoryBySlug = (slug: string) => api.getCategoryBySlug(slug) as Promise<Category | null>

/** 30 per page */
export async function getCategoryStreams(id: string, cursor: unknown = null): Promise<Page<Stream>> {
  const page = (await api.getCategoryStreams(id, cursor as null)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}
