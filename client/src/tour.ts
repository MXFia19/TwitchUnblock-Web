import { useSyncExternalStore } from 'react'
import { SITES } from '../../public/assets/js/move.js'
import { SITE_VERSION } from '../../public/assets/js/usage.js'
import { navigate, PATHS } from './router'
import { siteDefaults } from './site-defaults'
import { loadContributors, openSupport } from './support'
import { isTv } from './tv/remote'
import { isBusy, SEEN_KEY, showUnseen } from './whats-new'

// the first visit was not to home, so the tour waits for one
const PENDING_KEY = 'tu_tour_pending'
const ARRIVED_KEY = 'tu_arrived'
const START_MS = 900

// read on load, before the site writes anything
const isReturning = (() => {
  try { return [SEEN_KEY, 'tu_prefs', 'twitch_token', 'twitch_vod_history'].some((k) => localStorage.getItem(k)) } catch { return true }
})()

// a reload, a link opened from the site or its other address is the same visit
const isArriving = (() => {
  try {
    const isSame = sessionStorage.getItem(ARRIVED_KEY) || [location.origin, ...SITES].some((site) => document.referrer.startsWith(`${site}/`))
    sessionStorage.setItem(ARRIVED_KEY, '1')
    return !isSame && !isTv
  } catch { return false }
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
    isArriving ? loadContributors() : [],
    new Promise((done) => { setTimeout(done, START_MS) }),
  ])
  const isNew = isNewcomer()
  if (isNew === null) return
  const next = isNew ? showTour : showUnseen
  if (isArriving && !isBusy()) openSupport(contributors, next)
  else void next()
}
