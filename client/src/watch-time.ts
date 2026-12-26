// how long you have watched each channel, only in this browser
import { useSyncExternalStore } from 'react'
import { forget, read, write } from './lib/storage'
import { historyOwner } from './progress-sync'
import { getSession, subscribeSession } from './session'

/** the last watched at the end */
type Times = [login: string, seconds: number][]
type Playing = [video: HTMLVideoElement | undefined, login: string | undefined]

const GUEST_KEY = 'tu_watched'
const EVERY_MS = 10_000
// a hidden tab wakes up once a minute, and a sleeping computer hours later
const LONGEST_MS = 65_000
const MAX = 2000

const sources = new Set<() => Playing[]>()
const listeners = new Set<() => void>()
const redraw = () => { for (const fn of listeners) fn() }

// while Twitch can't confirm the session, the last account it confirmed
function ownKey() {
  const { status, userId } = getSession()
  if (status === 'out') return GUEST_KEY
  const id = userId ?? historyOwner()
  return id && `${GUEST_KEY}_${id}`
}

function timesIn(key: string): Times {
  const saved = read<unknown>(key, [])
  return Array.isArray(saved) ? saved.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])) : []
}

function add(key: string, more: Times) {
  const times = new Map(timesIn(key))
  for (const [login, seconds] of more) {
    const before = times.get(login) ?? 0
    times.delete(login)
    times.set(login, before + seconds)
  }
  write(key, [...times].slice(-MAX))
}

/** asks what is on screen every few seconds. returns how to stop */
export function countWatching(source: () => Playing[]) {
  sources.add(source)
  return () => { sources.delete(source) }
}

const isPlaying = (video?: HTMLVideoElement) => Boolean(video && !video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA)

export function startWatchTime() {
  let last = Date.now()
  setInterval(() => {
    const now = Date.now()
    const seconds = Math.round(Math.min(Math.max(now - last, 0), LONGEST_MS) / 1000)
    last = now
    const key = ownKey()
    const logins = new Set([...sources].flatMap((source) => source()).flatMap(([video, login]) => (login && isPlaying(video) ? login.toLowerCase() : [])))
    if (!key || !logins.size) return
    add(key, [...logins].map((login) => [login, seconds]))
    redraw()
  }, EVERY_MS)

  // like the history, what was watched signed out goes to the account
  const onSession = () => {
    const key = ownKey()
    const guest = timesIn(GUEST_KEY)
    if (key && key !== GUEST_KEY && guest.length) {
      add(key, guest)
      forget(GUEST_KEY)
    }
    redraw()
  }
  subscribeSession(onSession)
}

export function watchedSeconds() {
  const key = ownKey()
  return new Map(key ? timesIn(key) : [])
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function minutesOf(login: string) {
  const key = ownKey()
  const time = key && timesIn(key).find(([name]) => name === login.toLowerCase())
  return time ? Math.floor(time[1] / 60) : 0
}

export const useWatchedMinutes = (login: string) => useSyncExternalStore(subscribe, () => minutesOf(login))
