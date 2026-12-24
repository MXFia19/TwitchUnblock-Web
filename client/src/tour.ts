// the guided tour: once for newcomers, and again from the settings
import { useSyncExternalStore } from 'react'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { navigate, PATHS } from './router'
import { isBusy, SEEN_KEY, showUnseen } from './whats-new'

/** came through a link: it waits for the next visit to home */
const PENDING_KEY = 'tu_tour_pending'
/** home settles first */
const START_MS = 900

// read on load, before the site writes anything
const isReturning = (() => {
  try { return [SEEN_KEY, 'tu_prefs', 'twitch_token', 'twitch_vod_history'].some((k) => localStorage.getItem(k)) } catch { return true }
})()

type Tour = { isOpen: boolean; step: number; /** 1 forward, -1 back */ side: number }
let current: Tour = { isOpen: false, step: 0, side: 1 }
const listeners = new Set<() => void>()
function set(next: Partial<Tour>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useTour = () => useSyncExternalStore(subscribe, () => current)

export function openTour() {
  navigate(PATHS.home)
  set({ isOpen: true, step: 0, side: 1 })
}
export const closeTour = () => set({ isOpen: false })
export const goTo = (step: number) => set({ step, side: Math.sign(step - current.step) })

/** a self-hosted site can turn it off (SITE_DEFAULTS) */
const isOff = () => (window as { TU_CONFIG?: { defaultPrefs?: { tour?: boolean } } }).TU_CONFIG?.defaultPrefs?.tour === false

/** the tour the first time, then what is new */
function welcome() {
  try {
    if (isReturning && localStorage.getItem(PENDING_KEY) !== '1') return void showUnseen()
    localStorage.setItem(SEEN_KEY, SITE_VERSION)
    localStorage.removeItem(PENDING_KEY)
    if (isOff()) return
    if (location.pathname + location.search !== PATHS.home || isBusy()) localStorage.setItem(PENDING_KEY, '1')
    else openTour()
  } catch { /* no storage */ }
}

export const startWelcome = () => { setTimeout(welcome, START_MS) }
