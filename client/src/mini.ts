// the video goes on in a corner while you look around
import { useSyncExternalStore } from 'react'
import { playerPrefs, subscribePrefs } from './engine'
import { isPlaying } from './player/engine-player'
import { navigate, routeOf, subscribeRoute, WATCH_PAGES, type Route } from './router'
import { isTv } from './tv/remote'

const SHRINKS: Route['page'][] = ['channel', 'kick', 'video']
export const canShrink = (page: Route['page']) => SHRINKS.includes(page)

const here = () => location.pathname + location.search
const pageOf = (href: string) => routeOf(new URL(href, location.origin))?.page ?? 'home'
const isOn = () => !isTv && playerPrefs().prefs.miniPlayer !== false

let mini: string | null = null
const listeners = new Set<() => void>()
const show = (href: string | null) => {
  if (href === mini) return
  mini = href
  for (const fn of listeners) fn()
}

/** the page of the small video, or null */
export const miniHref = () => mini
export const useMini = () => useSyncExternalStore((fn) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}, miniHref)

export const closeMini = () => show(null)

/** what the video opens by itself, a raid or the next one of a list, stays where the video is */
export const playNext = (href: string) => (mini ? show(href) : navigate(href))

export function startMini() {
  let last = here()
  // before the page draws, so both change at once
  subscribeRoute(() => {
    const from = last
    last = here()
    if (WATCH_PAGES.includes(pageOf(last))) closeMini()
    else if (canShrink(pageOf(from)) && isOn() && isPlaying()) show(from)
  })
  subscribePrefs(() => { if (!isOn()) closeMini() })
}
