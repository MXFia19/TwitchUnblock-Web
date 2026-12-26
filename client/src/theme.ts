import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { crossfade } from './lib/crossfade'
import { routeOf, siteOf, subscribeRoute } from './router'
import { shownSites, subscribeShown } from './site'

/** names in i18n.js (accent_…, bg_…), colors in themes.css */
export const ACCENTS = ['twitch', 'blue', 'green', 'pink', 'orange', 'red', 'teal'] as const
export const BACKGROUNDS = ['auto', 'dark', 'oled', 'slate', 'light'] as const
export type Accent = (typeof ACCENTS)[number]
export type Background = (typeof BACKGROUNDS)[number]

const deviceIsLight = matchMedia('(prefers-color-scheme: light)')

const accent = () => ACCENTS.find((a) => a === playerPrefs().prefs.themeAccent) ?? 'twitch'
const background = () => BACKGROUNDS.find((b) => b === playerPrefs().prefs.themeBg) ?? 'dark'

function shownBackground() {
  const picked = background()
  if (picked !== 'auto') return picked
  return deviceIsLight.matches ? 'light' : 'dark'
}

// the default color is the one of the site on screen
const siteAccent = () => {
  const shown = shownSites()
  return shown === 'all' ? siteOf(routeOf(new URL(location.href))) : shown
}
const shownAccent = () => {
  const picked = accent()
  return picked === 'twitch' ? siteAccent() : picked
}
const subscribeSite = (fn: () => void) => {
  const stops = [subscribeShown(fn), subscribeRoute(fn)]
  return () => { for (const stop of stops) stop() }
}

export const useAccent = () => useSyncExternalStore(subscribePrefs, accent)
export const useSiteAccent = () => useSyncExternalStore(subscribeSite, siteAccent)
export const useBackground = () => useSyncExternalStore(subscribePrefs, background)

function paint(nextAccent: string, nextBg: string) {
  const root = document.documentElement
  root.dataset.accent = nextAccent
  root.dataset.bg = nextBg
  // the browser's own bar
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-bg').trim())
}

function applyTheme() {
  const root = document.documentElement
  const { accent: accentNow, bg: bgNow } = root.dataset
  const nextAccent = shownAccent()
  const nextBg = shownBackground()
  if (nextAccent === accentNow && nextBg === bgNow) return
  // a second transition would cut the one between channels
  if (root.hasAttribute('data-channel-move')) return paint(nextAccent, nextBg)
  // read again: the page can change before it runs
  crossfade(() => paint(shownAccent(), shownBackground()))
}

/** index.html already painted the saved theme, before anything shows */
export function startTheme() {
  paint(shownAccent(), shownBackground())
  subscribeShown(applyTheme)
  subscribeRoute(applyTheme)
  deviceIsLight.addEventListener('change', applyTheme)
}

export function pickTheme(change: { themeAccent: Accent } | { themeBg: Background }) {
  const { prefs, savePrefs } = playerPrefs()
  Object.assign(prefs, change)
  savePrefs()
}
