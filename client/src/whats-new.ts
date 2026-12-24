// what changed on the site: the unseen part on the next visit, and all of it from the settings
import { useSyncExternalStore } from 'react'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { routeOf, type Route } from './router'

export const SEEN_KEY = 'tu_seen_version'

/** newest first. the version is the date plus a letter: 2026.12.22d */
export type Entry = { version: string; items: Partial<Record<string, string[]>> & { en: string[] } }

// a plain file of the site and a big one: read when needed, and out of the build
// (a full address, or the dev server would take it for a module of its own)
const FILE = `${location.origin}/assets/js/changelog.js`
const load = async () => ((await import(/* @vite-ignore */ FILE)) as { CHANGELOG: Entry[] }).CHANGELOG

type WhatsNew = { isOpen: boolean; isAll: boolean; /** null while it loads */ entries: Entry[] | null; hasFailed: boolean }
let current: WhatsNew = { isOpen: false, isAll: false, entries: null, hasFailed: false }
const listeners = new Set<() => void>()
function set(next: Partial<WhatsNew>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useWhatsNew = () => useSyncExternalStore(subscribe, () => current)
export const closeWhatsNew = () => set({ isOpen: false })

export async function openChangelog() {
  set({ isOpen: true, isAll: true, entries: null, hasFailed: false })
  try { set({ entries: await load() }) } catch { set({ hasFailed: true }) }
}

/** a window or a menu is open */
export const isBusy = () => Boolean(document.querySelector('dialog[open], [popover="auto"]:popover-open'))

const WATCHING: Route['page'][] = ['channel', 'video', 'clip', 'multi']
const isWatching = () => WATCHING.includes(routeOf(new URL(location.href))?.page ?? 'home')

/** once per version, never over a video: it waits for the next visit */
export async function showUnseen() {
  const seen = localStorage.getItem(SEEN_KEY)
  if (seen === SITE_VERSION || isWatching()) return
  const all = await load().catch(() => null)
  if (!all || isBusy() || isWatching()) return
  localStorage.setItem(SEEN_KEY, SITE_VERSION)
  const entries = seen ? all.filter((e) => e.version > seen) : all.slice(0, 1)
  if (entries.length) set({ isOpen: true, isAll: false, entries, hasFailed: false })
}
