// the ui only talks to the engine through this file
import * as api from '../../public/assets/js/api.js'
import { timeLabel as rawTimeLabel } from '../../public/assets/js/chat/view.js'
import { startChannelPreview, stopChannelPreview } from '../../public/assets/js/chanpreview.js'
import { logError } from '../../public/assets/js/errlog.js'
import { initLang } from '../../public/assets/js/i18n.js'
import { store as rawStore } from '../../public/assets/js/store.js'
import { saveFile } from './lib/saveFile'
import { noteViewers } from './lib/viewers'
export { formatClock, formatDuration, toast, twitchTime } from '../../public/assets/js/util.js'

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
  history: { term: string; type: string; display: string; thumb?: string; streamer?: string }[]
  prefs: { localFollows?: string[] } & Record<string, unknown>
  savePrefs: () => void
  onPrefsSaved: (() => void) | null
  reloadFrom: (key: string | null) => boolean
  token: string | null
  getProgress: (id: string) => number
  setProgress: (id: string, seconds: number) => void
  getLength: (id: string) => number
  setLength: (id: string, seconds: number) => void
  addHistory: (id: string, type: string, title: string, extra: { thumb: string; streamer: string }) => void
}
const store = rawStore as unknown as Store

// before the first render
initLang(store.prefs.lang as string)

const NONE: string[] = []
export const followedLogins = (): string[] => store.prefs.localFollows ?? NONE

const followListeners = new Set<() => void>()
export function subscribeFollows(fn: () => void) {
  followListeners.add(fn)
  return () => { followListeners.delete(fn) }
}

export function toggleFollow(login: string) {
  const list = followedLogins()
  setFollows(list.includes(login) ? list.filter((l) => l !== login) : [login, ...list])
}

export function addFollows(logins: string[]) {
  const before = followedLogins().length
  setFollows([...new Set([...followedLogins(), ...logins])])
  return followedLogins().length - before
}

function setFollows(list: string[]) {
  store.prefs.localFollows = list.slice(0, 300)
  store.savePrefs()
  for (const fn of followListeners) fn()
}

const prefListeners = new Set<(isMine: boolean) => void>()
const notifyPrefs = (isMine: boolean) => { for (const fn of prefListeners) fn(isMine) }
store.onPrefsSaved = () => notifyPrefs(true)

/** `isMine`: changed in this tab */
export function subscribePrefs(fn: (isMine: boolean) => void) {
  prefListeners.add(fn)
  return () => { prefListeners.delete(fn) }
}

// each save writes every setting, so an old copy here would undo another tab's changes
export function followOtherTabs() {
  window.addEventListener('storage', (e) => {
    const before = followedLogins()
    if (e.storageArea !== localStorage || !store.reloadFrom(e.key) || e.key !== 'tu_prefs') return
    // a new array would ask Twitch again
    if (String(before) === String(followedLogins())) store.prefs.localFollows = before
    else for (const fn of followListeners) fn()
    notifyPrefs(false)
  })
}

export async function getChannels(logins: string[]) {
  const channels = (await api.getChannelsByLogins(logins)) as Channel[]
  noteViewers(channels.flatMap(({ login, stream }) => (stream ? { login, viewers: stream.viewers } : [])))
  return channels
}

export async function getTopStreams(language: string | null): Promise<Stream[]> {
  const page = (await api.getTopStreams(language)) as { items?: Stream[] }
  return page.items ?? []
}

export type StreamSort = 'VIEWER_COUNT' | 'VIEWER_COUNT_ASC' | 'RECENT'

export async function getLiveStreams(sort: StreamSort, cursor: unknown = null): Promise<Page<Stream>> {
  const page = (await api.getTopStreams(null, cursor as null, [], sort)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

export async function getTopCategories(cursor: unknown = null): Promise<Page<Category>> {
  const page = (await api.getTopCategories(cursor as null)) as { items?: Category[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}

// stream

export type LiveInfo = {
  id: string
  login: string
  name: string
  avatar: string
  hasSubs?: boolean
  /** recordingId: the video Twitch is saving it to, or '' */
  stream: { title: string; viewers: number; startedAt: string; game: string; gameSlug: string; tags: string[]; recordingId: string } | null
}

const known = new Map<string, LiveInfo>()
export const knownChannel = (login: string) => known.get(login) ?? null
const knownListeners = new Set<() => void>()
export function subscribeKnown(fn: () => void) {
  knownListeners.add(fn)
  return () => { knownListeners.delete(fn) }
}

export async function getChannelInfo(login: string): Promise<LiveInfo | null> {
  type Raw = {
    id: string; login: string; displayName: string; profileImageURL: string; roles: { isPartner: boolean; isAffiliate: boolean } | null
    stream: { title: string; viewersCount: number; createdAt: string; game: { displayName: string; slug: string } | null; freeformTags: { name: string }[] | null; archiveVideo: { id: string } | null } | null
  }
  const u = (await api.getChannelInfo(login)) as Raw | null
  if (!u) return null
  const s = u.stream
  const info: LiveInfo = {
    id: u.id,
    login: u.login,
    name: u.displayName || u.login,
    avatar: u.profileImageURL,
    hasSubs: Boolean(u.roles?.isPartner || u.roles?.isAffiliate),
    stream: s ? {
      title: s.title, viewers: s.viewersCount, startedAt: s.createdAt, game: s.game?.displayName ?? '', gameSlug: s.game?.slug ?? '',
      tags: [...new Set((s.freeformTags ?? []).map((tag) => tag.name))], recordingId: s.archiveVideo?.id ?? '',
    } : null,
  }
  known.set(info.login, info)
  if (s) noteViewers([{ login: info.login, viewers: s.viewersCount }])
  for (const fn of knownListeners) fn()
  return info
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

export type ExtensionPanel = {
  type: 'EXTENSION'; id: string; name: string; summary: string; icon: string; screenshots: string[]; url: string
  /** only for the Emotes Showcase extension */
  emotes: EmoteGroup[]
}

export type EmoteGroup = { kind: 'tier' | 'follower' | 'bits'; tier: number; emotes: { id: string; token: string }[] }

const EMOTES_SHOWCASE = '3yumzvi6r4wfycsk7vt1kbtto9s0n3'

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

// the engine only reads text panels: this adds the extensions, and the order of both
async function getExtensionPanels(login: string) {
  type Raw = {
    panels: { id: string; slotID?: string }[] | null
    channel: { selfInstalledExtensions: { installation: {
      activationConfig: { slot: string; anchor: string; state: string }
      extension: { name: string; clientID: string; summary: string; iconURLs: { square100: string | null } | null; screenshotURLs: string[] | null }
    } }[] | null } | null
  }
  const data = (await api.gql(`query($l: String!) { user(login: $l) {
    panels { id ... on ExtensionPanel { slotID } }
    channel { selfInstalledExtensions { installation {
      activationConfig { slot anchor state }
      extension { name clientID summary iconURLs { square100 } screenshotURLs }
    } } }
  } }`, { l: login })) as { user: Raw | null } | null
  if (!data?.user?.panels) return null
  const active = new Map((data.user.channel?.selfInstalledExtensions ?? [])
    .filter(({ installation: i }) => i.activationConfig?.anchor === 'PANEL' && i.activationConfig.state === 'ACTIVE')
    .map(({ installation: i }) => [i.activationConfig.slot, i.extension]))
  const hasShowcase = [...active.values()].some((e) => e.clientID === EMOTES_SHOWCASE)
  const emotes = hasShowcase ? await getChannelEmotes(login).catch(() => []) : []
  const panels = new Map<string, ExtensionPanel>()
  for (const { id, slotID } of data.user.panels) {
    const e = slotID ? active.get(slotID) : undefined
    if (e) panels.set(id, {
      type: 'EXTENSION', id, name: e.name, summary: e.summary, icon: e.iconURLs?.square100 ?? '', screenshots: e.screenshotURLs ?? [],
      url: `https://www.twitch.tv/popout/${login}/extensions/${e.clientID}/panel`,
      emotes: e.clientID === EMOTES_SHOWCASE ? emotes : [],
    })
  }
  return { order: data.user.panels.map((p) => p.id), panels }
}

async function getChannelEmotes(login: string): Promise<EmoteGroup[]> {
  type Emote = { id: string; token: string; type: string }
  type Raw = {
    subscriptionProducts: { tier: string; emotes: Emote[] | null }[] | null
    cheer: { badgeTierEmotes: Emote[] | null } | null
    channel: { localEmoteSets: { emotes: Emote[] | null }[] | null } | null
  }
  const data = (await api.gql(`query($l: String!) { user(login: $l) {
    subscriptionProducts { tier emotes { id token type } }
    cheer { badgeTierEmotes(filter: ALL) { id token type } }
    channel { localEmoteSets { emotes { id token type } } }
  } }`, { l: login })) as { user: Raw | null } | null
  const user = data?.user
  const tiers = (user?.subscriptionProducts ?? [])
    .map((p): EmoteGroup => ({ kind: 'tier', tier: Number(p.tier) / 1000, emotes: p.emotes ?? [] }))
    .sort((a, b) => a.tier - b.tier)
  const local = (user?.channel?.localEmoteSets ?? []).flatMap((s) => s.emotes ?? [])
  const groups: EmoteGroup[] = [
    ...tiers,
    { kind: 'follower', tier: 0, emotes: local.filter((e) => e.type === 'FOLLOWER') },
    { kind: 'bits', tier: 0, emotes: user?.cheer?.badgeTierEmotes ?? [] },
  ]
  return groups.filter((g) => g.emotes.length > 0)
}

export type LiveLinks = { links: Record<string, string>; variants?: Record<string, unknown>; source?: string; error?: string }

export const isGeoBlocked = async (login: string, error: unknown) => {
  const { code, status } = (error ?? {}) as { code?: string; status?: number }
  if (code === 'geo_blocked') return true
  return (status === 404 || status === 400) && await api.liveCountryRules(login) as boolean
}

export const getLive = (login: string, avoid: string | null = null) => api.getLive(login, { avoid: avoid as null }) as Promise<LiveLinks>
export const isCustomSource = (id: string) => api.isCustomSource(id) as boolean

/** the box needs a <video>. only one preview plays at a time */
export const startPreview = (box: HTMLElement | null, login: string) => startChannelPreview(box, login)
export const stopPreview = () => stopChannelPreview()

export const playerPrefs = () => ({ prefs: store.prefs, savePrefs: () => store.savePrefs() })

export function linksAvoiding(base: string, { links, source }: LiveLinks): Record<string, string> | null {
  // a relay that is the source itself has no stand-in
  if (base === api.SOFIA_BASE && api.isRelaySource(source)) return null
  const without = base === api.RELAY_BASE ? api.withoutRelay : base === api.SOFIA_BASE ? api.withoutSofia : null
  if (!without || !api.markWorkerDown(base)) return null
  logError('lecteur', `relais injoignable (${new URL(base).host}) : lecture par un autre`)
  return without(links) as Record<string, string>
}

// more than this and the main relay is not really back
const MAX_RETURNS = 2

/** back to the main relay once it returns, so the backups rest */
export function followMainRelay(kind: 'live' | 'vod', current: LiveLinks, move: (links: Record<string, string>) => void) {
  let returns = 0
  const onBack = () => {
    const next = api.backToRelay(current.links, { keepSofia: kind === 'live' && api.isRelaySource(current.source) }) as Record<string, string>
    if (JSON.stringify(next) === JSON.stringify(current.links)) return
    // Sofia's monthly traffic can't carry recorded videos: those always go back
    const isVodOnSofia = kind === 'vod' && Object.values(current.links).some((url) => api.vpsRelayOf(url) === api.SOFIA_BASE)
    if (++returns > MAX_RETURNS && !isVodOnSofia) return
    move(next)
  }
  addEventListener('tu-relay-back', onBack)
  return () => removeEventListener('tu-relay-back', onBack)
}

// recorded videos

/** `length` in seconds, `date` in ms */
export type Video = {
  /** Twitch's number, or `<stream>-<start>` for an unlisted one */
  id: string
  login: string
  title: string
  length: number
  date: number
  thumb: string
  views: number | null
  game: string
}

/** deleted or hidden, rebuilt from the stream itself */
export const isUnlisted = (id: string) => id.includes('-')

type RawVideo = { id: string; title: string; publishedAt: string; lengthSeconds: number; viewCount: number; previewThumbnailURL: string }

const toVideo = (login: string) => (v: RawVideo): Video => ({
  id: v.id, login, title: v.title, length: v.lengthSeconds, date: Date.parse(v.publishedAt),
  thumb: v.previewThumbnailURL, views: v.viewCount ?? null, game: '',
})

export async function getVideos(login: string, cursor: unknown = null): Promise<Page<Video>> {
  type Raw = { videos?: RawVideo[]; after: string | null; more: boolean; refused?: boolean } | null
  const page = (cursor ? await api.getChannelVideosAfter(login, cursor as string) : await api.getChannelVideos(login)) as Raw
  if (page?.refused) throw new Error('refused')
  return { items: (page?.videos ?? []).map(toVideo(login)), cursor: page?.more ? page.after : null }
}

/** the 50 newest */
export async function getHighlights(login: string): Promise<Page<Video>> {
  return { items: ((await api.getHighlights(login)) as RawVideo[]).map(toVideo(login)), cursor: null }
}

export async function getPastStreams(login: string): Promise<Video[]> {
  type Raw = { streams?: { login: string; streamID: string; epoch: number; title: string; game: string; duration: number }[] }
  const { streams = [] } = (await api.getRecoverableStreams(login)) as Raw
  return streams.map((s) => ({
    id: `${s.streamID}-${s.epoch}`, login: s.login, title: s.title, length: s.duration, date: s.epoch * 1000, thumb: '', views: null, game: s.game,
  }))
}

export type Collection = {
  id: string
  title: string
  description: string
  /** can be more than `videos`, which stops at 100 */
  total: number
  videos: Video[]
}

type RawCollection = {
  id: string; title: string; description: string | null
  items: { totalCount: number; edges: { node: (RawVideo & { owner: { login: string } | null }) | null }[] } | null
}

// 100 is the limit without an account. deleted videos count too, so fewer can bring none
const COLLECTION = `id title description items(first: 100) { totalCount edges { node { ... on Video {
  id title publishedAt lengthSeconds viewCount previewThumbnailURL(width: 320, height: 180) owner { login }
} } } }`

function toCollection(c: RawCollection): Collection {
  // deleted videos come empty, and a repeated one would play in a loop
  const videos = new Map((c.items?.edges ?? []).flatMap(({ node: v }) => (v?.id ? [[v.id, toVideo(v.owner?.login ?? '')(v)] as const] : [])))
  return { id: c.id, title: c.title, description: c.description ?? '', total: c.items?.totalCount ?? 0, videos: [...videos.values()] }
}

export async function getCollections(login: string): Promise<Collection[]> {
  type Raw = { user: { collections: { edges: { node: RawCollection }[] } | null } | null } | null
  const data = (await api.gql(`query($l: String!) { user(login: $l) { collections(first: 100) { edges { node { ${COLLECTION} } } } } }`, { l: login })) as Raw
  if (!data) throw new Error('refused')
  return (data.user?.collections?.edges ?? []).map((e) => toCollection(e.node)).filter((c) => c.videos.length)
}

export async function getCollection(id: string): Promise<Collection | null> {
  const data = (await api.gql(`query($i: ID!) { collection(id: $i) { ${COLLECTION} } }`, { i: id })) as { collection: RawCollection | null } | null
  return data?.collection ? toCollection(data.collection) : null
}

export type VideoInfo = Video & { channel: { id: string; login: string; name: string; avatar: string } }

export async function getVideoInfo(id: string, login: string): Promise<VideoInfo | null> {
  if (isUnlisted(id)) {
    const [channel, streams] = await Promise.all([getChannelInfo(login), getPastStreams(login).catch(() => [])])
    if (!channel) return null
    const known = streams.find((s) => s.id === id)
    return { ...(known ?? { id, login, title: '', length: 0, date: Number(id.split('-')[1]) * 1000, thumb: '', views: null, game: '' }), channel }
  }
  type Raw = {
    id: string; title: string; lengthSeconds: number; createdAt: string; previewThumbnailURL: string
    owner: { id: string; login: string; displayName: string; profileImageURL: string } | null; game: { displayName: string } | null
  }
  const v = (await api.getVodMeta(id)) as Raw | null
  if (!v?.owner) return null
  const { owner } = v
  const channel = { id: owner.id, login: owner.login, name: owner.displayName || owner.login, avatar: owner.profileImageURL }
  if (!known.has(owner.login)) known.set(owner.login, { ...channel, stream: null })
  return {
    id, login: owner.login, title: v.title, length: v.lengthSeconds, date: Date.parse(v.createdAt), thumb: v.previewThumbnailURL, views: null, game: v.game?.displayName ?? '',
    channel,
  }
}

/** throws with `status` when the video is gone */
export function getVideoLinks(id: string, login: string, avoid: string | null = null): Promise<LiveLinks> {
  const [stream = '', epoch = ''] = id.split('-')
  return (isUnlisted(id) ? api.resolveRecovery(login, stream, epoch) : api.getVodLinks(id, { avoid: avoid as null })) as Promise<LiveLinks>
}

export const hasOtherWorker = (base: string) => Boolean(api.hasOtherWorker(base))

export type VideoMarkers = { chapters: { title: string; start: number }[]; muted: unknown[]; broadcastStart: number | null }
export const getVideoMarkers = (id: string) => api.getVodMarkers(id) as Promise<VideoMarkers>
export type Storyboard = { sheets: string[]; count: number; interval: number }
export const getVideoStoryboard = (id: string) => api.getVodStoryboard(id) as Promise<Storyboard | null>
type EngineStoryboard = Parameters<typeof api.paintStoryboard>[1]
export const storyboardSheet = (sb: Storyboard, at: number) => api.storyboardFrame(sb as EngineStoryboard, at, 1).url as string
export const paintStoryboard = (el: HTMLElement, sb: Storyboard, at: number, width: number) => { api.paintStoryboard(el, sb as EngineStoryboard, at, width) }

// same keys as the engine
const progressKey = (id: string) => (isUnlisted(id) ? `recovered-${id.split('-')[0]}` : id)

export function watchedRatio(id: string, length = 0) {
  const total = length || store.getLength(progressKey(id))
  return total ? Math.min(1, store.getProgress(progressKey(id)) / total) : 0
}

export function resumePoint(id: string, length: number) {
  const at = store.getProgress(progressKey(id))
  const total = length || store.getLength(progressKey(id))
  return at < 10 || (total && at > total - 30) ? 0 : at
}

export type UnfinishedVideo = { id: string; title: string; thumb: string; streamer: string; at: number; length: number }

export function unfinishedVideos(): UnfinishedVideo[] {
  return store.history.flatMap(({ term: id, type, display, thumb = '', streamer = '' }) => {
    const length = store.getLength(id)
    const at = type === 'vod' ? resumePoint(id, length) : 0
    return at ? [{ id, title: display, thumb, streamer, at, length }] : []
  })
}

/** in seconds */
export const savedProgress = (id: string) => store.getProgress(progressKey(id))
export const savedLength = (id: string) => store.getLength(progressKey(id))

const watchListeners = new Set<() => void>()
const notifyWatched = () => { for (const fn of watchListeners) fn() }

export function subscribeWatched(fn: () => void) {
  watchListeners.add(fn)
  return () => { watchListeners.delete(fn) }
}

export function saveProgress(id: string, seconds: number, length: number) {
  store.setProgress(progressKey(id), seconds)
  if (Number.isFinite(length) && length > 0) store.setLength(progressKey(id), length)
  notifyWatched()
}

export function rememberVideo(v: Pick<VideoInfo, 'id' | 'title' | 'thumb'> & { channel: { name: string } }) {
  store.addHistory(v.id, 'vod', v.title, { thumb: v.thumb, streamer: v.channel.name })
  notifyWatched()
}

// schedule

/** ms */
export type ScheduledStream = {
  id: string; start: number; end: number | null; title: string; category: string; recurring: boolean; canceled: boolean
}

export type Schedule = {
  /** four weeks, in order. the first ones may be over */
  segments: ScheduledStream[]
  vacation: { start: number; end: number } | null
}

export async function getSchedule(login: string, channelId: string): Promise<Schedule> {
  const schedule = (await api.getChannelSchedule(login, channelId as unknown as null)) as Schedule | null
  if (!schedule) throw new Error('refused')
  return schedule
}

export const timeLabel = (ms: number) => rawTimeLabel(ms, store.prefs.timeFormat as string)

// clips

export const CLIP_RANGES = { '24hr': 'LAST_DAY', '7d': 'LAST_WEEK', '30d': 'LAST_MONTH', all: 'ALL_TIME' } as const
export type ClipRange = keyof typeof CLIP_RANGES

/** `length` in seconds, `date` in ms */
export type Clip = {
  slug: string
  title: string
  length: number
  date: number
  thumb: string
  views: number
  author: string
}

type RawClip = { slug: string; title: string; viewCount: number; durationSeconds: number; createdAt: string }

const toClip = (c: RawClip) => ({ slug: c.slug, title: c.title, length: c.durationSeconds, date: Date.parse(c.createdAt), views: c.viewCount })

export async function getClips(login: string, range: ClipRange, cursor: unknown = null): Promise<Page<Clip>> {
  type Raw = { items: (RawClip & { thumbnailURL: string; curator: { displayName: string } | null })[]; cursor: unknown }
  // with an account, the last pages need the channel's id
  const id = known.get(login)?.id ?? null
  const from = cursor ? { ...cursor, broadcasterId: id } : null
  const page = (await api.getClips(login, CLIP_RANGES[range], from as null, id as null)) as Raw
  return { items: page.items.map((c) => ({ ...toClip(c), thumb: c.thumbnailURL, author: c.curator?.displayName ?? '' })), cursor: page.cursor }
}

export type ClipInfo = Omit<Clip, 'thumb' | 'author'> & {
  game: string
  links: Record<string, string>
  channel: { id: string; login: string; name: string; avatar: string }
  /** where it was cut from, `offset` in seconds. null once that video is gone */
  video: { id: string; offset: number } | null
}

export async function getClip(slug: string): Promise<ClipInfo | null> {
  type Raw = RawClip & {
    links: Record<string, string>; game: { displayName: string } | null; video: { id: string } | null; videoOffsetSeconds: number | null
    broadcaster: { id: string; login: string; displayName: string; profileImageURL: string } | null
  }
  const c = (await api.getClip(slug)) as Raw | null
  if (!c?.broadcaster || !Object.keys(c.links).length) return null
  const { broadcaster: b, videoOffsetSeconds: offset } = c
  const channel = { id: b.id, login: b.login, name: b.displayName || b.login, avatar: b.profileImageURL }
  if (!known.has(b.login)) known.set(b.login, { ...channel, stream: null })
  return { ...toClip(c), links: c.links, game: c.game?.displayName ?? '', channel, video: c.video && offset !== null ? { id: c.video.id, offset } : null }
}

export async function saveClipFile({ links, title }: ClipInfo) {
  const [best] = Object.entries(links).sort(([a], [b]) => parseInt(b) - parseInt(a))
  if (!best) return
  const res = await fetch(best[1])
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const name = title.replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'clip'
  saveFile(new Blob([await res.blob()], { type: 'video/mp4' }), `${name}.mp4`)
}

// Twitch account

export type TokenCheck = { userId: string | null; login: string | null; scopes: string[]; offline?: boolean }

export type LoginOptions = { chooseAccount?: boolean; mod?: boolean }

/** stores the `state` to check on return */
export const loginUrl = (opts?: LoginOptions) => api.loginUrl(opts) as string

// so the next sign-in asks for the moderator permissions again
export function rememberModTools(scopes: string[]) {
  if (!api.hasModScopes(scopes)) return
  try { localStorage.setItem(api.MOD_TOOLS_KEY, '1') } catch { /* no storage */ }
}

// without this, the next sign-in would silently reconnect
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

export function revokeToken(token: string) {
  return fetch('https://id.twitch.tv/oauth2/revoke', {
    method: 'POST',
    body: new URLSearchParams({ client_id: api.HELIX_CLIENT_ID, token }),
  }).catch(() => {})
}

// search and directory

export type Page<T> = { items: T[]; cursor: unknown }

export type ChannelHit = { login: string; name: string; avatar: string; viewers: number | null }

type RawUser = { login: string; displayName?: string; profileImageURL?: string; stream?: { viewersCount?: number } | null }

export async function searchChannels(q: string): Promise<ChannelHit[]> {
  const users = (await api.searchChannels(q)) as RawUser[]
  return users.map((u) => ({
    login: u.login,
    name: u.displayName || u.login,
    avatar: u.profileImageURL ?? '',
    viewers: u.stream ? u.stream.viewersCount ?? 0 : null,
  }))
}

export const searchCategories = (q: string) => api.searchCategories(q) as Promise<Category[]>

export const getCategoryBySlug = (slug: string) => api.getCategoryBySlug(slug) as Promise<Category | null>

export const getCategoriesByIds = (ids: string[]) => api.getCategoriesByIds(ids) as Promise<Category[]>

export async function getCategoryStreams(id: string, cursor: unknown = null, language: string | null = null): Promise<Page<Stream>> {
  const page = (await api.getCategoryStreams(id, cursor as null, language as null)) as { items?: Stream[]; cursor?: unknown }
  return { items: page.items ?? [], cursor: page.cursor ?? null }
}
