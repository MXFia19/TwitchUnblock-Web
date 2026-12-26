// the apps read and write this format too. never the Twitch token
import { useSyncExternalStore } from 'react'
import { LANGS } from '../../public/assets/js/i18n.js'
import { validQualityPref } from '../../public/assets/js/player.js'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { applyChatPrefs } from './chat/engine-chat'
import { addFollows, followedLogins, playerPrefs } from './engine'
import { changeLang } from './i18n'
import { validLanguage } from './lib/languages'
import { mergeHidden, mergePins } from './lib/mergeLists'
import { saveFile } from './lib/saveFile'
import { FOLLOW_SORTS } from './lib/sortFollowed'
import { MAX_CATEGORIES, MAX_CHANNELS, MAX_KICK, MAX_PINNED, type HiddenCategory, type HiddenChannel, type KickSaved, type SavedCategory } from './lists'
import { addLeftVideos, leftVideos, type LeftVideo } from './progress-sync'
import { LINKS } from './project-links'
import { accountFollows } from './push'
import { bool, hidden, list, login, pins, SHARED } from './settings-sync'
import { ACCENTS, BACKGROUNDS } from './theme'

const FORMAT = 'twitchunblock-backup'
const MAX_BYTES = 2_000_000
const MAX_LEFT = 50
const MAX_SECONDS = 7 * 24 * 3600

/** only what this site lets you change, so a file cannot point it to another server */
export const SETTINGS: typeof SHARED = {
  ...SHARED,
  lang: (v) => (v === null || LANGS.some((l) => l.id === v) ? v : undefined),
  qualityPref: (v) => (validQualityPref(v) ? v : undefined),
  lowLatency: bool,
  clickPause: bool,
  bgDataSaver: bool,
  adBackup: bool,
  subAdFree: bool,
  higherQualities: bool,
  chatSync: bool,
  multiChat: bool,
  audioCompressor: bool,
  liveProgress: bool,
  mentionSound: bool,
  mentionVolume: (v) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : undefined),
  groupMessages: bool,
  chatImages: bool,
  showRecommendations: bool,
  sidebarTime: bool,
  miniPlayer: bool,
  catLang: (v) => (v === null ? null : validLanguage(v) ?? undefined),
  showTwitch: bool,
  showKick: bool,
  followingHome: bool,
  followSort: (v) => FOLLOW_SORTS.find((s) => s === v),
  themeAccent: (v) => ACCENTS.find((a) => a === v),
  hiddenHeader: list(LINKS.length, (s) => LINKS.find((l) => l.id === s)?.id ?? null),
  themeBg: (v) => BACKGROUNDS.find((b) => b === v),
}

type Fields = Record<string, unknown>
const fields = (v: unknown): Fields => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Fields) : {})
const rows = (v: unknown) => (Array.isArray(v) ? v.map(fields) : [])
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

export function exportBackup() {
  const { prefs } = playerPrefs()
  const now = new Date().toISOString()
  const backup = {
    format: FORMAT,
    version: 1,
    platform: 'web',
    exportedAt: now,
    follows: followedLogins(),
    accountFollows: accountFollows(),
    followedCategories: prefs.followedCategories ?? [],
    kick: { follows: prefs.kickFollows ?? [], pinned: prefs.kickPinned ?? [], categories: prefs.kickCategories ?? [] },
    hidden: { channels: prefs.hiddenChannels ?? [], categories: prefs.hiddenCategories ?? [] },
    settings: Object.fromEntries(['pinned', ...Object.keys(SETTINGS)].map((k) => [k, prefs[k]])),
    continueWatching: leftVideos(),
  }
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  saveFile(file, `twitchunblock-web-${SITE_VERSION}-${now.slice(0, 10)}.json`)
}

export type Added = { channels: number; videos: number }

export async function importBackup(file: File): Promise<Added | null> {
  const backup = await readBackup(file)
  if (!backup) return null
  const settings = fields(backup.settings)
  const { prefs, savePrefs } = playerPrefs()
  const langBefore = prefs.lang

  const mine = new Set(accountFollows())
  const follows = [backup.follows, backup.accountFollows].flatMap((v) => list(Infinity, login)(v) ?? [])
  const channels = addFollows(follows.filter((l) => !mine.has(l))) + addKick(prefs as Lists, fields(backup.kick))

  for (const [key, valid] of Object.entries(SETTINGS)) {
    const value = Object.hasOwn(settings, key) ? valid(settings[key]) : undefined
    if (value !== undefined) prefs[key] = value
  }
  addLists(prefs as Lists, backup, settings)
  savePrefs()
  applyChatPrefs()
  if (prefs.lang !== langBefore) changeLang((prefs.lang as string | null) ?? '')
  return { channels, videos: addLeftVideos(videosIn(backup)) }
}

async function readBackup(file: File): Promise<Fields | null> {
  if (file.size > MAX_BYTES) return null
  try {
    const backup = fields(JSON.parse(await file.text()))
    return backup.format === FORMAT ? backup : null
  } catch {
    return null
  }
}

type Lists = {
  kickFollows?: KickSaved[]
  kickPinned?: string[]
  pinned?: string[]
  followedCategories?: SavedCategory[]
  kickCategories?: SavedCategory[]
  hiddenChannels?: HiddenChannel[]
  hiddenCategories?: HiddenCategory[]
}

function addKick(prefs: Lists, kick: Fields) {
  const mine = prefs.kickFollows ?? []
  const added = rows(kick.follows).flatMap(({ id, slug: raw, name, avatar }): KickSaved[] => {
    const slug = text(raw, 61).toLowerCase()
    if (typeof id !== 'number' || !/^[\w-]{1,60}$/.test(slug)) return []
    const photo = text(avatar, 500)
    return [{ id, slug, name: text(name, 100) || slug, avatar: photo.startsWith('https://') ? photo : '' }]
  })
  const bySlug = new Map(mine.map((c) => [c.slug, c]))
  for (const c of added) if (!bySlug.has(c.slug)) bySlug.set(c.slug, c)
  const follows = [...bySlug.values()].slice(0, MAX_KICK)
  const theirs = list(MAX_KICK, (s) => (follows.some((c) => `kick/${c.slug}` === s) ? s : null))(kick.pinned) ?? []
  prefs.kickFollows = follows
  prefs.kickPinned = mergePins(prefs.kickPinned ?? [], theirs, null, MAX_KICK)
  return follows.length - mine.length
}

function joinCategories(mine: SavedCategory[] = [], theirs: unknown): SavedCategory[] {
  const added = rows(theirs).flatMap(({ id, name, box, slug }): SavedCategory[] =>
    (typeof id === 'string' && typeof name === 'string' ? [{ id, name: name.slice(0, 100), box: text(box, 500), slug: text(slug, 200) || undefined }] : []))
  return [...new Map([...added, ...mine].map((c) => [c.id, c])).values()].slice(0, MAX_CATEGORIES)
}

// nothing here is lost, and what is followed does not stay hidden
function addLists(prefs: Lists, backup: Fields, settings: Fields) {
  prefs.pinned = mergePins(prefs.pinned ?? [], pins(settings.pinned) ?? [], null, MAX_PINNED)

  prefs.followedCategories = joinCategories(prefs.followedCategories, backup.followedCategories)
  // one without its slug could not be opened
  prefs.kickCategories = joinCategories(prefs.kickCategories, fields(backup.kick).categories).filter((c) => c.slug && /^kick\/\d+$/.test(c.id))
  const followedIds = new Set([...prefs.followedCategories, ...prefs.kickCategories].map((c) => c.id))

  const theirs = hidden(fields(backup.hidden))
  const followed = new Set([...followedLogins(), ...accountFollows()])
  prefs.hiddenChannels = mergeHidden(prefs.hiddenChannels ?? [], theirs.channels, null, (c) => c.login, MAX_CHANNELS)
    .filter((c) => !followed.has(c.login))
  prefs.hiddenCategories = mergeHidden(prefs.hiddenCategories ?? [], theirs.categories, null, (c) => c.id, MAX_CATEGORIES)
    .filter((c) => !followedIds.has(c.id))
}

function videosIn(backup: Fields): LeftVideo[] {
  return rows(backup.continueWatching).slice(0, MAX_LEFT).flatMap((v) => {
    const id = text(v.id, 41)
    const position = Number(v.position)
    if (!/^\d{1,20}(-\d{1,20})?$/.test(id) || !(position > 30 && position < MAX_SECONDS)) return []
    const thumb = text(v.thumb, 500)
    const addedAt = Number(v.addedAt)
    return [{
      id, position,
      title: text(v.title, 300) || `VOD ${id}`,
      // a date to come would keep it first forever
      addedAt: addedAt > 0 ? Math.min(addedAt, Date.now()) : 0,
      length: Number(v.length) || 0,
      thumb: thumb.startsWith('https://') ? thumb : undefined,
      streamer: text(v.streamer, 60) || undefined,
    }]
  })
}

let isOpen = false
const listeners = new Set<() => void>()
function setOpen(next: boolean) {
  isOpen = next
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }

export const useBackupOpen = () => useSyncExternalStore(subscribe, () => isOpen)
export const openBackup = () => setOpen(true)
export const closeBackup = () => setOpen(false)
