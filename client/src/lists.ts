// channels pinned on top, and what stays out of the lists. same format as the previous interface
import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs, type Category, type Channel, type Stream } from './engine'
import type { Async } from './lib/useAsync'

export type HiddenChannel = { login: string; name: string; at: number }
export type HiddenCategory = { id: string; name: string; box: string; at: number }

export const MAX_PINNED = 300
export const MAX_CHANNELS = 500
export const MAX_CATEGORIES = 200

/** kept as plain words. people and words only hide in the chat, and emotes show as their name */
type Words = 'hiddenTags' | 'blockedUsers' | 'hiddenEmotes' | 'mutedWords'
type Lists = { pinned: string[]; hiddenChannels: HiddenChannel[]; hiddenCategories: HiddenCategory[] } & Record<Words, string[]>

const NONE: never[] = []
const read = <K extends keyof Lists>(key: K): Lists[K] => (playerPrefs().prefs[key] as Lists[K] | undefined) ?? NONE

function save<K extends keyof Lists>(key: K, list: Lists[K]) {
  const { prefs, savePrefs } = playerPrefs()
  prefs[key] = list
  savePrefs()
}

const useList = <K extends keyof Lists>(key: K) => useSyncExternalStore(subscribePrefs, () => read(key))

export const usePinned = () => useList('pinned')
export const useHiddenChannels = () => useList('hiddenChannels')
export const useHiddenCategories = () => useList('hiddenCategories')
export const useHiddenTags = () => useList('hiddenTags')
export const useHiddenWords = (key: Words) => useList(key)

const HIDING = ['hiddenChannels', 'hiddenCategories', 'hiddenTags', 'blockedUsers', 'hiddenEmotes', 'mutedWords'] as const
export const useHasHidden = () => useSyncExternalStore(subscribePrefs, () => HIDING.some((key) => read(key).length > 0))

export function togglePin(login: string) {
  const pins = read('pinned')
  save('pinned', pins.includes(login) ? pins.filter((l) => l !== login) : [...pins, login].slice(-MAX_PINNED))
}

/** live channels stay before offline ones, each part with its pinned channels first */
export function pinnedFirst(channels: Channel[], pins: string[]) {
  const rank = (c: Channel) => (c.stream ? 0 : 2) + (pins.includes(c.login) ? 0 : 1)
  return pins.length ? channels.toSorted((a, b) => rank(a) - rank(b)) : channels
}

export const showChannel = (login: string) => save('hiddenChannels', read('hiddenChannels').filter((c) => c.login !== login))
export const showCategory = (id: string) => save('hiddenCategories', read('hiddenCategories').filter((c) => c.id !== id))
export const showWord = (key: Words, word: string) => save(key, read(key).filter((w) => w !== word))

export const hasTag = (s: Stream, tags: string[]) => tags.length > 0 && s.tags.some((tag) => tags.includes(tag.toLowerCase()))

/** without the hidden ones. a followed channel always shows */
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

// ── window with what is hidden ──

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
