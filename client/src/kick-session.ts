// your account on Kick: name, photo and writing in its chat
import { useSyncExternalStore } from 'react'
import { toast } from '../../public/assets/js/util.js'
import { OFFICIAL_URL } from '../../public/assets/js/api.js'
import { t, ui } from './i18n'

type Session = { name: string; avatar: string; access: string; refresh: string; expiresAt: number }
type Pending = { state: string; verifier: string; back: string }
type Tokens = { access_token: string; refresh_token: string; expires_in: number }

const KEY = 'unblock.kick'
const PENDING = 'unblock.kick.pending'
const API = 'https://api.kick.com/public/v1'
const SCOPES = 'user:read chat:write'
const TIMEOUT_MS = 10_000
const EARLY_MS = 60_000
// never a personal Worker: it lacks the site's keys. in dev, vite.config.ts answers it
const TOKEN_URL = `${import.meta.env.DEV ? '' : OFFICIAL_URL}/api/kick`

const clientId = (window as { TU_CONFIG?: { kickClientId?: string } }).TU_CONFIG?.kickClientId
export const canConnectKick = Boolean(clientId && window.crypto?.subtle)

// read on load, before startKick takes it
export const isBackFromKick = (() => {
  try { return sessionStorage.getItem(PENDING) !== null } catch { return false }
})()

class Refused extends Error {}

function load(): Session | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null } catch { return null }
}

let current = canConnectKick ? load() : null
const listeners = new Set<() => void>()

function show(next: Session | null) {
  current = next
  for (const fn of listeners) fn()
}

function save(next: Session | null) {
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch { /* no storage */ }
  show(next)
}

export const getKickSession = () => current
export function subscribeKick(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useKickSession = () => useSyncExternalStore(subscribeKick, getKickSession)

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
// has to match the one of the app on Kick, slash included
const redirectUri = () => `${location.origin}/`

export async function connectKick() {
  const verifier = random()
  const state = random()
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
  try { sessionStorage.setItem(PENDING, JSON.stringify({ state, verifier, back: location.href } satisfies Pending)) } catch { return toast(ui('kickFailed')) }
  location.href = `https://id.kick.com/oauth/authorize?${new URLSearchParams({
    client_id: clientId!, response_type: 'code', redirect_uri: redirectUri(), state, scope: SCOPES, code_challenge: challenge, code_challenge_method: 'S256',
  })}`
}

async function askTokens(body: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (res.status === 400 || res.status === 401) throw new Refused('kick: token refused')
  if (!res.ok) throw new Error(`kick token: ${res.status}`)
  const { access_token: access, refresh_token: refresh, expires_in: seconds } = (await res.json()) as Tokens
  return { access, refresh, expiresAt: Date.now() + seconds * 1000 }
}

async function finish(code: string, verifier: string) {
  try {
    const tokens = await askTokens({ code, verifier, redirectUri: redirectUri() })
    const res = await fetch(`${API}/users`, { headers: { Authorization: `Bearer ${tokens.access}` }, signal: AbortSignal.timeout(TIMEOUT_MS) })
    const [me] = res.ok ? ((await res.json()) as { data: { name: string; profile_picture: string }[] }).data : []
    if (!me) throw new Error(`kick user: ${res.status}`)
    save({ ...tokens, name: me.name, avatar: me.profile_picture })
  } catch {
    toast(ui('kickFailed'))
  }
}

/** back from Kick's page: before the router reads the address */
export function startKick() {
  if (!canConnectKick) return
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) show(load()) })
  // the back button brings the page as it was left
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    try { sessionStorage.removeItem(PENDING) } catch { /* no storage */ }
    show(load())
  })
  let pending: Pending | null = null
  try {
    pending = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null') as Pending | null
    sessionStorage.removeItem(PENDING)
  } catch { /* no storage */ }
  if (!pending) return
  const query = new URLSearchParams(location.search)
  const code = query.get('state') === pending.state ? query.get('code') : null
  if (location.pathname === '/') history.replaceState(null, '', pending.back)
  if (code) void finish(code, pending.verifier)
  else toast(t('login_cancelled'))
}

// each refresh token works once: one tab at a time
const accessToken = (stale?: string) => navigator.locks.request(KEY, async () => {
  const saved = load() ?? current
  if (!saved) throw new Refused('kick: signed out')
  if (saved.access !== stale && saved.expiresAt - EARLY_MS > Date.now()) return saved.access
  try {
    const next = { ...saved, ...(await askTokens({ refresh: saved.refresh })) }
    // signed out meanwhile
    if (!current) throw new Refused('kick: signed out')
    save(next)
    return next.access
  } catch (e) {
    if (e instanceof Refused) save(null)
    throw e
  }
})

/** the id of the message */
export async function sendToKick(userId: number, content: string): Promise<string> {
  const post = (token: string) => fetch(`${API}/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ broadcaster_user_id: userId, content, type: 'user' }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const token = await accessToken()
  let res = await post(token)
  if (res.status === 401) res = await post(await accessToken(token))
  if (!res.ok) throw new Error(`kick chat: ${res.status}`)
  const { data } = (await res.json()) as { data: { is_sent: boolean; message_id: string } }
  if (!data.is_sent) throw new Error('kick chat: not sent')
  return data.message_id
}

export function disconnectKick() {
  const refresh = current?.refresh
  save(null)
  if (refresh) void fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revoke: refresh }), keepalive: true }).catch(() => {})
}
