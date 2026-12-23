// Twitch popup → index.html posts the token → checked and saved here
import { useSyncExternalStore } from 'react'
import { toast } from '../../public/assets/js/util.js'
import { t } from './i18n'
import {
  getAvatar, loginUrl, markSignedOut, rememberModTools, revokeToken, setStoredToken, storedToken, validateToken,
  type LoginOptions,
} from './engine'
import { flushProgress } from './progress-sync'
import { flushSettings } from './settings-sync'
import { pingSignedIn } from './usage'

/** the engine's chat reads this shape as is */
export type Session = {
  /** offline: there is a token, but Twitch does not answer */
  status: 'checking' | 'offline' | 'out' | 'in'
  token: string | null
  userId: string | null
  login: string | null
  avatar: string | null
  scopes: string[]
  canChat: boolean
  needRescope: boolean
}

const SIGNED_OUT: Session = {
  status: 'out', token: null, userId: null, login: null, avatar: null, scopes: [], canChat: false, needRescope: false,
}

let current: Session = storedToken() ? { ...SIGNED_OUT, status: 'checking' } : SIGNED_OUT
const listeners = new Set<() => void>()

function update(next: Omit<Session, 'canChat' | 'needRescope'>) {
  const canChat = Boolean(next.token && next.login && next.scopes.includes('chat:read') && next.scopes.includes('chat:edit'))
  current = { ...next, canChat, needRescope: Boolean(next.token) && !canChat }
  for (const fn of listeners) fn()
}

export const getSession = () => current
export function subscribeSession(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useSession = () => useSyncExternalStore(subscribeSession, getSession)

const RETRY_MS = 30_000
const LAST_SEND_MS = 5000
let retryTimer = 0
/** goes up on every attempt, so a late answer cannot reopen a session */
let attempt = 0

async function adopt(token: string) {
  const mine = ++attempt
  clearTimeout(retryTimer)
  const v = await validateToken(token)
  if (mine !== attempt) return
  if (!v) {
    setStoredToken(null)
    update(SIGNED_OUT)
    return
  }
  setStoredToken(token)
  // Twitch is down and the token is still saved: do not say signed out, retry
  if (v.offline) {
    retryTimer = window.setTimeout(retrySession, RETRY_MS)
    return update({ ...SIGNED_OUT, status: 'offline' })
  }
  rememberModTools(v.scopes)
  update({ status: 'in', token, userId: v.userId, login: v.login, scopes: v.scopes, avatar: null })
  if (!v.login) return
  const avatar = await getAvatar(v.login)
  if (current.token === token) update({ ...current, avatar })
}

export function retrySession() {
  const token = storedToken()
  if (token && current.status === 'offline') void adopt(token)
}

/** in a popup, or in the page on phones and when it is blocked */
export function signIn(opts?: LoginOptions) {
  const url = loginUrl(opts)
  const isTouch = matchMedia('(pointer: coarse)').matches
  const left = (screen.width - 500) / 2
  const top = (screen.height - 720) / 2
  const popup = isTouch ? null : window.open(url, 'TwitchLogin', `width=500,height=720,left=${left},top=${top}`)
  if (popup) return
  try { sessionStorage.setItem('tu_login_back', location.pathname + location.search + location.hash) } catch { /* no storage */ }
  location.href = url
}

export function signOut() {
  // read before clearing: if Twitch never answered, it is only in storage
  const token = current.token ?? storedToken()
  // needs the token, so it goes before clearing it and Twitch waits for it
  const sent = Promise.race([Promise.allSettled([flushSettings(), flushProgress()]), new Promise((done) => setTimeout(done, LAST_SEND_MS))])
  attempt++
  clearTimeout(retryTimer)
  markSignedOut()
  setStoredToken(null)
  update(SIGNED_OUT)
  if (token) void sent.finally(() => revokeToken(token))
}

function onLoginMessage(e: MessageEvent) {
  if (e.origin !== location.origin || typeof e.data !== 'string') return
  if (e.data === 'tu-login-cancelled') return toast(t('login_cancelled'))
  if (!e.data.includes('access_token=')) return
  const params = new URLSearchParams(e.data.replace(/^#/, ''))
  const token = params.get('access_token')
  let expected: string | null = null
  try { expected = localStorage.getItem('tu_oauth_state') } catch { /* no storage */ }
  if (!token || !expected || params.get('state') !== expected) return
  try { localStorage.removeItem('tu_oauth_state') } catch { /* no storage */ }
  void adopt(token).then(() => { if (current.status === 'in') pingSignedIn() })
}

export function startSession() {
  window.addEventListener('message', onLoginMessage)
  window.addEventListener('online', retrySession)
  const token = storedToken()
  if (token) void adopt(token)
}
