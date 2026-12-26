import { useSyncExternalStore } from 'react'
import { SITES } from '../../public/assets/js/move.js'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { isBackFromKick } from './kick-session'
import { navigate, PATHS } from './router'
import { siteDefaults } from './site-defaults'
import { loadContributors, openSupport } from './support'
import { isTv } from './tv/remote'
import { isBusy, SEEN_KEY, showUnseen } from './whats-new'

// the first visit was not to home, so the tour waits for one
const PENDING_KEY = 'tu_tour_pending'
const START_MS = 900

// read on load, before the site writes anything
const isReturning = (() => {
  try { return [SEEN_KEY, 'tu_prefs', 'twitch_token', 'twitch_vod_history'].some((k) => localStorage.getItem(k)) } catch { return true }
})()

const isReload = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'
// a link opened from the site or its other address, or back from signing in
const isInside = () => [location.origin, ...SITES, 'https://id.twitch.tv'].some((site) => document.referrer.startsWith(`${site}/`))
// a reload keeps the referrer it had
const isGreeted = !isTv && (isReload() || !(isInside() || isBackFromKick))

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

/** null without storage */
function isNewcomer() {
  try {
    if (isReturning && localStorage.getItem(PENDING_KEY) !== '1') return false
    localStorage.setItem(SEEN_KEY, SITE_VERSION)
    if (siteDefaults.tour === false) return false
    localStorage.setItem(PENDING_KEY, '1')
    return true
  } catch { return null }
}

function showTour() {
  if (location.pathname + location.search !== PATHS.home || isBusy()) return
  localStorage.removeItem(PENDING_KEY)
  openTour()
}

export async function startWelcome() {
  const [contributors] = await Promise.all([
    isGreeted ? loadContributors() : [],
    new Promise((done) => { setTimeout(done, START_MS) }),
  ])
  const isNew = isNewcomer()
  if (isNew === null) return
  const next = isNew ? showTour : showUnseen
  if (isGreeted && !isBusy()) openSupport(contributors, next)
  else void next()
}
