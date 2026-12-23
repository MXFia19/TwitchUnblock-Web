// live notifications (web push). the worker keeps this browser's subscription with the followed
// channels, and sw.js shows what it sends
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { followedLogins, playerPrefs } from './engine'
import { lang, subscribeLang } from './i18n'
import { navigate, PATHS, routeOf } from './router'
import { getSession } from './session'

/** the worker takes no more */
export const MAX_CHANNELS = 500
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000
const READY_MS = 10_000
/** the worker limits how often the list is sent */
const PICK_MS = 1500

// ── this browser ──

export const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
const isInstalled = matchMedia('(display-mode: standalone)').matches || Boolean((navigator as { standalone?: boolean }).standalone)
const isSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** install: an iPhone only notifies from the home screen */
export const support = isIos && !isInstalled ? 'install' : isSupported ? 'ready' : 'none'

// ── saved. the previous interface used the same keys ──

type Saved = { on: boolean; hash?: string; at?: number; ep?: string; n?: number }

const STATE_KEY = 'tu_push'
const MUTED_KEY = 'tu_push_muted'

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? '') as T } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* no storage */ }
}
const saved = () => read<Saved>(STATE_KEY, { on: false })
const isOn = () => support === 'ready' && Notification.permission === 'granted' && saved().on

// ── what the window shows ──

/** i18n.js keys */
type Note = { key: 'push_denied' | 'push_failed' | 'push_failed_brave' | 'push_test_sent'; isError: boolean }

type Push = {
  isOpen: boolean
  isOn: boolean
  isBusy: boolean
  /** the browser dropped the subscription */
  isLost: boolean
  /** channels the worker kept */
  count: number
  /** followed channels, notified or not */
  followed: string[]
  muted: ReadonlySet<string>
  note: Note | null
}

let current: Push = {
  isOpen: false, isOn: isOn(), isBusy: false, isLost: false, count: saved().n ?? 0,
  followed: followedLogins(), muted: new Set(read<string[]>(MUTED_KEY, [])), note: null,
}
const listeners = new Set<() => void>()
function set(next: Partial<Push>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const usePush = () => useSyncExternalStore(subscribe, () => current)

export const openNotifications = () => set({ isOpen: true, isOn: isOn(), note: null })
export const closeNotifications = () => set({ isOpen: false })

// ── channels ──

let account: { userId: string; logins: string[] } | null = null

/** with an account, wait for its follows: the worker replaces the whole list */
function isListReady() {
  const { status, userId } = getSession()
  return status === 'out' || (status === 'in' && account?.userId === userId)
}

/** the ones of this device first, so the limit never drops them */
function followed() {
  const { status, userId } = getSession()
  const mine = status === 'in' && account?.userId === userId ? account?.logins ?? [] : []
  return [...new Set([...followedLogins(), ...mine])]
}

const wanted = () => followed().filter((l) => !current.muted.has(l)).slice(0, MAX_CHANNELS)

/** the language too: the notifications are written in it */
const hashOf = (channels: string[]) => `${lang()}:${channels.toSorted().join(',')}`

/** after every read of the follows. null when Twitch did not answer */
export function followsRead(userId: string | null, logins: string[] | null) {
  if (!logins) return
  if (userId) account = { userId, logins }
  set({ followed: followed() })
  void sync()
}

let pickTimer = 0
export function setMuted(muted: ReadonlySet<string>) {
  write(MUTED_KEY, [...muted])
  set({ muted })
  clearTimeout(pickTimer)
  pickTimer = window.setTimeout(sync, PICK_MS)
}

// ── subscription ──

function keyBytes(base64url: string) {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (c) => c.charCodeAt(0))
}

async function subscription() {
  const worker = await navigator.serviceWorker.getRegistration()
  return worker ? worker.pushManager.getSubscription() : null
}

class PushServiceError extends Error {}

/** the current one, or a new one. needs the permission */
async function subscribeBrowser() {
  const late = new Promise<never>((_, reject) => { setTimeout(() => reject(new Error('no service worker')), READY_MS) })
  const worker = await Promise.race([navigator.serviceWorker.ready, late])
  const existing = await worker.pushManager.getSubscription()
  if (existing) return existing
  const key = (await api.pushKey()) as string
  return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
    .catch((cause: unknown) => { throw new PushServiceError('refused', { cause }) })
}

async function send(sub: PushSubscription) {
  const channels = wanted()
  const before = saved().ep
  const kept = (await api.pushSubscribe(sub.toJSON(), channels, lang(), before && before !== sub.endpoint ? before : '')) as { channels?: number }
  // sw.js reads it when the browser renews the subscription on its own
  for (const name of ['tu-push', 'tu-shell-v1']) {
    caches.open(name).then((c) => c.put('/__push-api', new Response(api.API_URL as string))).catch(() => {})
  }
  const count = kept?.channels ?? channels.length
  write(STATE_KEY, { on: true, hash: hashOf(channels), at: Date.now(), ep: sub.endpoint, n: count } satisfies Saved)
  set({ isOn: true, isLost: false, count })
}

export async function turnOn() {
  set({ isBusy: true, note: null })
  try {
    // first thing in the click: Safari asks for it
    if (await Notification.requestPermission() !== 'granted') return set({ note: { key: 'push_denied', isError: true } })
    await send(await subscribeBrowser())
  } catch (e) {
    // Brave ships with the push service off
    const isBrave = 'brave' in navigator && e instanceof PushServiceError
    set({ note: { key: isBrave ? 'push_failed_brave' : 'push_failed', isError: true } })
  } finally {
    set({ isBusy: false })
  }
}

// one at a time: a sync could turn on again what is being turned off
let queue = Promise.resolve()
const inTurn = (job: () => Promise<void>) => (queue = queue.then(job, job))

export async function turnOff() {
  write(STATE_KEY, { on: false } satisfies Saved)
  set({ isOn: false, isLost: false, note: null })
  await inTurn(async () => {
    write(STATE_KEY, { on: false } satisfies Saved)
    set({ isOn: false })
    const sub = await subscription().catch(() => null)
    if (!sub) return
    await api.pushUnsubscribe(sub.toJSON()).catch(() => {})
    await sub.unsubscribe().catch(() => {})
  })
}

let failedAt = 0

/** sends the list again when it, the language or the subscription changed, or once a day */
const sync = () => inTurn(async () => {
  if (!isOn() || !isListReady()) return
  let sub = await subscription().catch(() => null)
  if (!sub && Date.now() - failedAt > HOUR_MS) {
    sub = await subscribeBrowser().catch(() => null)
    failedAt = sub ? 0 : Date.now()
  }
  if (!isOn()) return
  if (!sub) return set({ isLost: true })
  const last = saved()
  if (hashOf(wanted()) === last.hash && sub.endpoint === last.ep && Date.now() - (last.at ?? 0) < DAY_MS) return
  // the next read of the follows tries again
  await send(sub).catch(() => {})
})

export async function sendTest() {
  set({ isBusy: true, note: null })
  try {
    const sub = await subscription()
    if (!sub) throw new Error('no subscription')
    await api.pushTest(sub.toJSON(), lang())
    set({ note: { key: 'push_test_sent', isError: false } })
  } catch {
    set({ note: { key: 'push_failed', isError: true } })
  } finally {
    set({ isBusy: false })
  }
}

// ── the iPhone app ──

const APP_SCHEMES: Record<string, string> = { app: 'twitchunblock', test: 'twitchunblock-test' }

/** a notification was tapped. its channel can open in the app, and then no stream starts here */
export function openNotification(href: string) {
  const route = routeOf(new URL(href, location.origin))
  const scheme = isIos && APP_SCHEMES[playerPrefs().prefs.notifApp as string]
  if (!scheme || route?.page !== 'channel') return navigate(href)
  navigate(PATHS.videos(route.login))
  location.href = `${scheme}://live/${route.login}`
}

/** the site opened by a notification (?notif, from sw.js) or by the apps (?install) */
export function startPush() {
  subscribeLang(() => void sync())
  const url = new URL(location.href)
  const isTapped = url.searchParams.has('notif')
  const isInstall = url.searchParams.get('install') === 'notifications'
  if (!isTapped && !isInstall) return
  url.searchParams.delete('notif')
  url.searchParams.delete('install')
  history.replaceState(history.state, '', url)
  if (isInstall) openNotifications()
  if (isTapped) openNotification(url.href)
}
