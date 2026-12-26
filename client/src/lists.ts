import { useMemo, useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs, type Category, type Channel, type Stream } from './engine'
import type { Async } from './lib/useAsync'
import type { Site } from './site'

export type HiddenChannel = { login: string; name: string; at: number }
export type HiddenCategory = { id: string; name: string; box: string; at: number }
export type SavedCategory = { id: string; name: string; box: string; /** missing in the ones saved by older versions */ slug?: string }
export type KickSaved = { id: number; slug: string; name: string; avatar: string }

export const MAX_PINNED = 300
export const MAX_CHANNELS = 500
export const MAX_CATEGORIES = 200
export const MAX_KICK = 100

// all but the tags only hide in the chat
type Words = 'hiddenTags' | 'blockedUsers' | 'hiddenEmotes' | 'mutedWords'
type Lists = { pinned: string[]; kickPinned: string[]; kickFollows: KickSaved[]; followedCategories: SavedCategory[]; kickCategories: SavedCategory[]; hiddenChannels: HiddenChannel[]; hiddenCategories: HiddenCategory[] } & Record<Words, string[]>

const NONE: never[] = []
const read = <K extends keyof Lists>(key: K): Lists[K] => (playerPrefs().prefs[key] as Lists[K] | undefined) ?? NONE

function save<K extends keyof Lists>(key: K, list: Lists[K]) {
  const { prefs, savePrefs } = playerPrefs()
  prefs[key] = list
  savePrefs()
}

const useList = <K extends keyof Lists>(key: K) => useSyncExternalStore(subscribePrefs, () => read(key))

// apart: Twitch's pins sync with the account, and Kick's names mean nothing there
export function usePinned() {
  const [pins, kick] = [useList('pinned'), useList('kickPinned')]
  return useMemo(() => (kick.length ? [...pins, ...kick] : pins), [pins, kick])
}
export const useHiddenChannels = () => useList('hiddenChannels')
export const useHiddenCategories = () => useList('hiddenCategories')
export const useHiddenTags = () => useList('hiddenTags')
export const useHiddenWords = (key: Words) => useList(key)

const HIDING = ['hiddenChannels', 'hiddenCategories', 'hiddenTags', 'blockedUsers', 'hiddenEmotes', 'mutedWords'] as const
export const useHasHidden = () => useSyncExternalStore(subscribePrefs, () => HIDING.some((key) => read(key).length > 0))

export function togglePin(login: string) {
  const key = login.includes('/') ? 'kickPinned' : 'pinned'
  const pins = read(key)
  save(key, pins.includes(login) ? pins.filter((l) => l !== login) : [...pins, login].slice(-MAX_PINNED))
}

export const useKickSaved = () => useList('kickFollows')

export function toggleKick(channel: KickSaved) {
  const saved = read('kickFollows')
  const rest = saved.filter((c) => c.slug !== channel.slug)
  const isOn = rest.length === saved.length
  if (!isOn) save('kickPinned', read('kickPinned').filter((l) => l !== `kick/${channel.slug}`))
  save('kickFollows', isOn ? [channel, ...rest].slice(0, MAX_KICK) : rest)
}

const categoriesKey = (id: string) => (id.includes('/') ? 'kickCategories' : 'followedCategories')
export const useSavedCategories = (site: Site) => useList(site === 'kick' ? 'kickCategories' : 'followedCategories')

export function toggleCategory({ id, name, box, slug }: Category) {
  const key = categoriesKey(id)
  const saved = read(key)
  const rest = saved.filter((c) => c.id !== id)
  const isOn = rest.length === saved.length
  if (isOn) showCategory(id)
  save(key, isOn ? [{ id, name, box, slug }, ...rest].slice(0, MAX_CATEGORIES) : rest)
}

export function pinnedFirst(channels: Channel[], pins: string[]) {
  const rank = (c: Channel) => (c.stream ? 0 : 2) + (pins.includes(c.login) ? 0 : 1)
  return pins.length ? channels.toSorted((a, b) => rank(a) - rank(b)) : channels
}

export const showChannel = (login: string) => save('hiddenChannels', read('hiddenChannels').filter((c) => c.login !== login))
export const showCategory = (id: string) => save('hiddenCategories', read('hiddenCategories').filter((c) => c.id !== id))
export const showWord = (key: Words, word: string) => save(key, read(key).filter((w) => w !== word))

export const hasTag = (s: Stream, tags: string[]) => tags.length > 0 && s.tags.some((tag) => tags.includes(tag.toLowerCase()))

export function useVisibleStreams(streams: Stream[], followed: Async<Channel[]>) {
  const hidden = new Set(useHiddenChannels().map((c) => c.login))
  const tags = useHiddenTags()
  return streams.filter((s) => (!hidden.has(s.login) && !hasTag(s, tags)) || isFollowed(followed, s.login))
}

export const isFollowed = (followed: Async<Channel[]>, login: string) => followed.status === 'ready' && followed.data.some((c) => c.login === login)

export function useVisibleCategories(categories: Category[]) {
  const hidden = new Set(useHiddenCategories().map((c) => c.id))
  return categories.filter((c) => !hidden.has(c.id))
}

let isOpen = false
const openListeners = new Set<() => void>()
function setOpen(next: boolean) {
  isOpen = next
  for (const fn of openListeners) fn()
}
const subscribeOpen = (fn: () => void) => { openListeners.add(fn); return () => { openListeners.delete(fn) } }

export const useHiddenOpen = () => useSyncExternalStore(subscribeOpen, () => isOpen)
export const openHidden = () => setOpen(true)
export const closeHidden = () => setOpen(false)
