// Sesión de Twitch del cliente. Mismo flujo que main.js del original:
// ventana emergente a id.twitch.tv → index.html recoge el token y lo manda
// con postMessage → aquí se valida con Twitch y se guarda.
import { useSyncExternalStore } from 'react'
import { toast } from '../../public/assets/js/util.js'
import { t } from './i18n'
import {
  getAvatar, loginUrl, markSignedOut, rememberModTools, revokeToken, setStoredToken, storedToken, validateToken,
  type LoginOptions,
} from './engine'

/** Misma forma que el `session` de main.js: el chat del motor la lee tal cual. */
export type Session = {
  /** `offline`: hay un token guardado, pero Twitch no contesta de quién es. */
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
let retryTimer = 0
/** Sube en cada intento y al cerrar sesión: una respuesta atrasada no la reabre. */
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
  // Twitch no responde: el token sigue guardado, así que la interfaz no dice
  // «sin sesión» (sería mentira). Se reintenta solo, al volver la red o con el
  // botón de la barra; mientras, lo que no pide cuenta sigue funcionando.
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

/** Vuelve a preguntar a Twitch de quién es el token guardado. */
export function retrySession() {
  const token = storedToken()
  if (token && current.status === 'offline') void adopt(token)
}

/** Abre Twitch en una ventana; en teléfono, o si el navegador la bloquea, va en la misma página. */
export function signIn(opts?: LoginOptions) {
  const url = loginUrl(opts)
  const isTouch = matchMedia('(pointer: coarse)').matches
  const left = (screen.width - 500) / 2
  const top = (screen.height - 720) / 2
  const popup = isTouch ? null : window.open(url, 'TwitchLogin', `width=500,height=720,left=${left},top=${top}`)
  if (popup) return
  try { sessionStorage.setItem('tu_login_back', location.pathname + location.search + location.hash) } catch { /* sin almacenamiento */ }
  location.href = url
}

export function signOut() {
  // Se lee antes de borrar: si Twitch no respondió, solo está en el almacén.
  const token = current.token ?? storedToken()
  attempt++
  clearTimeout(retryTimer)
  markSignedOut()
  setStoredToken(null)
  update(SIGNED_OUT)
  if (token) void revokeToken(token)
}

function onLoginMessage(e: MessageEvent) {
  if (e.origin !== location.origin || typeof e.data !== 'string') return
  if (e.data === 'tu-login-cancelled') return toast(t('login_cancelled'))
  if (!e.data.includes('access_token=')) return
  const params = new URLSearchParams(e.data.replace(/^#/, ''))
  const token = params.get('access_token')
  let expected: string | null = null
  try { expected = localStorage.getItem('tu_oauth_state') } catch { /* sin almacenamiento */ }
  if (!token || !expected || params.get('state') !== expected) return
  try { localStorage.removeItem('tu_oauth_state') } catch { /* sin almacenamiento */ }
  void adopt(token)
}

/** Una vez al arrancar: escucha el regreso de Twitch y revisa el token guardado. */
export function startSession() {
  window.addEventListener('message', onLoginMessage)
  window.addEventListener('online', retrySession)
  const token = storedToken()
  if (token) void adopt(token)
}
