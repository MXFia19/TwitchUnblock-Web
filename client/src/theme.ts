import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'

/** names in i18n.js: accent_… and bg_… colors in themes.css */
export const ACCENTS = ['twitch', 'blue', 'green', 'pink', 'orange', 'red', 'teal'] as const
export const BACKGROUNDS = ['auto', 'dark', 'oled', 'slate', 'light'] as const
export type Accent = (typeof ACCENTS)[number]
export type Background = (typeof BACKGROUNDS)[number]

const deviceIsLight = matchMedia('(prefers-color-scheme: light)')

const accent = () => ACCENTS.find((a) => a === playerPrefs().prefs.themeAccent) ?? 'twitch'
const background = () => BACKGROUNDS.find((b) => b === playerPrefs().prefs.themeBg) ?? 'dark'

/** what auto means on this device right now */
function shownBackground() {
  const picked = background()
  if (picked !== 'auto') return picked
  return deviceIsLight.matches ? 'light' : 'dark'
}

export const useAccent = () => useSyncExternalStore(subscribePrefs, accent)
export const useBackground = () => useSyncExternalStore(subscribePrefs, background)

function paint(nextAccent: string, nextBg: string) {
  const root = document.documentElement
  root.dataset.accent = nextAccent
  root.dataset.bg = nextBg
  // the browser's own bar
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-bg').trim())
}

/** the whole page crossfades to its new colors */
function applyTheme() {
  const { accent: shownAccent, bg: shownBg } = document.documentElement.dataset
  const nextAccent = accent()
  const nextBg = shownBackground()
  if (nextAccent === shownAccent && nextBg === shownBg) return
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (isStill || !document.startViewTransition) return paint(nextAccent, nextBg)
  document.startViewTransition(() => paint(nextAccent, nextBg))
}

/** index.html already painted the saved one. a backup or another tab can change it too */
export function startTheme() {
  paint(accent(), shownBackground())
  subscribePrefs(applyTheme)
  deviceIsLight.addEventListener('change', applyTheme)
}

export function pickTheme(change: { themeAccent: Accent } | { themeBg: Background }) {
  const { prefs, savePrefs } = playerPrefs()
  Object.assign(prefs, change)
  savePrefs()
}
