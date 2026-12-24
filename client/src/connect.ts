// the extension acts with this browser's Twitch session, so the token never gets here
import { useCallback, useState, useSyncExternalStore } from 'react'
import {
  canAccount, canIdentity, canRecap, connect as rawConnect, EVENTS_KEEP_EVERY, installUrlFor, proxySlots, updateFor,
} from '../../public/assets/js/connect.js'
import { errorText as rawErrorText, freshDrop } from '../../public/assets/js/chat/connect-live.js'
import { setExtProxies } from '../../public/assets/js/api.js'
import { chatAccountEvent, chatDropsStale } from './chat/engine-chat'
import { toast } from './engine'
import { lang, t } from './i18n'
import { useAsync } from './lib/useAsync'
import { read, write } from './lib/storage'
import { isLivePlaying } from './player/engine-player'
import { getSession, subscribeSession, useSession } from './session'
import { isTv } from './tv/remote'

type ConnectState = {
  availability: 'idle' | 'detecting' | 'absent' | 'on' | 'off'
  version: string | null
  /** undefined until known, null without a Twitch session in this browser */
  session: { login: string } | null | undefined
  settings: { autoClaim: boolean; allowSpend: boolean } | null
}

export type AccountEvent =
  | { type: 'prediction'; result: 'WIN' | 'LOSE' | 'REFUND'; points: number }
  | { type: 'drop'; dropId: string; ready: boolean; claimed: boolean; needsLink: boolean }
  | { type: 'points' | 'chest' }

export type ConnectError = Error & { code: string; detail?: string }

type Connect = {
  start: () => void
  state: () => ConnectState
  mismatch: () => { ext: string; site: string } | null
  setSiteLogin: (login: string | null) => void
  onChange: (fn: () => void) => () => void
  onEvent: (fn: (e: AccountEvent) => void) => () => void
  refreshStatus: () => Promise<unknown>
  /** spending, following and clipping only work right inside the user's click */
  request: <T>(op: string, args?: Record<string, unknown>) => Promise<T>
}

export const connect = rawConnect as unknown as Connect
type Raw = Parameters<typeof canAccount>[0]
const raw = () => connect.state() as Raw
export const hasRecap = () => canRecap(raw())

/** isSpent: a late answer may have gone through, so it does not say to try again */
export const connectError = (e: unknown, isSpent = false) => rawErrorText(e, '', isSpent) as string

export function connectReady(ms: number): Promise<void> {
  const isSettled = () => !['idle', 'detecting'].includes(connect.state().availability)
  if (isSettled() || !wasHere()) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => { off(); clearTimeout(timer); resolve() }
    const off = connect.onChange(() => { if (isSettled()) done() })
    const timer = setTimeout(done, ms)
  })
}

const subscribe = (fn: () => void) => connect.onChange(fn)
const mismatchKey = () => { const m = connect.mismatch(); return m ? `${m.ext} ${m.site}` : '' }

export function useConnect() {
  const state = useSyncExternalStore(subscribe, connect.state)
  const [ext, site] = useSyncExternalStore(subscribe, mismatchKey).split(' ')
  const s = state as Raw
  return {
    ...state,
    mismatch: ext && site ? { ext, site } : null,
    /** drops, follows and clips, from version 0.3.0 */
    hasDrops: canAccount(s),
    hasBadge: canIdentity(s),
    hasRecap: canRecap(s),
    installUrl: installUrlFor(s) as string,
    update: updateFor(s) as { latest: string; current: string } | null,
  }
}

export function useActingLogin(): string | null {
  const { hasDrops, session, mismatch } = useConnect()
  return hasDrops && !mismatch ? session?.login ?? null : null
}

/** only the site's account, or the sidebar would not show the follow */
export function useFollowingLogin(): string | null {
  const acting = useActingLogin()
  const site = useSession()
  return site.status === 'in' && site.login?.toLowerCase() === acting ? acting : null
}

export const canInstall = !isTv && !/Android|iPhone|iPad|iPod/.test(navigator.userAgent)

type Answer<T> = { data?: T; error?: string }

/** a null op asks nothing, a new stamp asks again */
export function useAnswer<T>(op: string | null, args: string, stamp: unknown = 0) {
  const [tries, setTries] = useState(0)
  const load = useCallback(
    () => connect.request<T>(op!, JSON.parse(args)).then((data): Answer<T> => ({ data }), (e): Answer<T> => ({ error: connectError(e) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [op, args, stamp, tries],
  )
  const answer = useAsync(op ? load : null)
  const { data, error }: Answer<T> = answer.status === 'ready' ? answer.data : {}
  return { data, error, reload: () => setTries((n) => n + 1) }
}

export type ConnectView = 'home' | 'drops' | 'badge' | 'recap'
type Drawer = {
  isOpen: boolean
  opened: number
  view: ConnectView
  /** goes up when drops change on their own */
  drops: number
  follows: number
}

let current: Drawer = { isOpen: false, opened: 0, view: 'home', drops: 0, follows: 0 }
const listeners = new Set<() => void>()
function set(next: Partial<Drawer>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribeDrawer = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useConnectDrawer = () => useSyncExternalStore(subscribeDrawer, () => current)

export function openConnect(view: ConnectView = 'home') {
  set({ isOpen: true, opened: current.opened + 1, view })
  if (['on', 'off'].includes(connect.state().availability)) void connect.refreshStatus()
}
export const showConnect = (view: ConnectView) => set({ view })
export const closeConnect = () => set({ isOpen: false })
export const followsChanged = () => set({ follows: current.follows + 1 })

export type Drop = { id: string; name: string; imageUrl: string | null; currentMinutes: number; requiredMinutes: number; claimed: boolean; dropInstanceId: string | null }
export type Campaign = { id: string; name: string; gameName: string | null; gameBoxArt: string | null; started: boolean; startsAt: number | null; endsAt: number | null; needsLink: boolean; linkUrl: string | null; drops: Drop[] }
export type Inventory = { campaigns: Campaign[] }

/** has to start inside the click */
export async function claimDrop(drop: Drop) {
  const done = await connect.request<{ claimed: boolean }>('drops.claim', { dropInstanceId: drop.dropInstanceId }).catch((e: unknown) => { throw new Error(connectError(e)) })
  if (!done.claimed) throw new Error(t('drops_not_claimed'))
  // so the event that follows does not announce it again
  freshDrop(drop.name)
  chatDropsStale()
}

let keptAt = 0
// without this the extension stops sending events after a while
function keepEvents() {
  if (!canAccount(raw()) || (document.hidden && !isLivePlaying())) return
  if (Date.now() - keptAt < EVENTS_KEEP_EVERY - 1000) return
  keptAt = Date.now()
  connect.request('events.keep').catch(() => {})
}

const points = (n: number) => new Intl.NumberFormat(lang()).format(n)

async function onEvent(e: AccountEvent) {
  chatAccountEvent(e)
  if (e.type === 'prediction') {
    if (e.result === 'WIN') return toast(t('pred_result_won', { n: points(e.points) }), 'success')
    return toast(e.result === 'LOSE' ? t('pred_result_lost') : t('pred_refunded', { n: points(e.points) }))
  }
  if (e.type !== 'drop' || (!e.claimed && !e.ready)) return
  const all = await connect.request<Inventory>('drops.inventory').catch(() => null)
  const name = all?.campaigns.flatMap((c) => c.drops).find((d) => d.id === e.dropId)?.name
  set({ drops: current.drops + 1 })
  // the chat may have said it already
  if (!freshDrop(name || e.dropId)) return
  const key = e.claimed ? 'claimed' : e.needsLink ? 'link' : 'ready'
  toast(name ? t(`drops_${key}_toast`, { n: name }) : t(`drops_${key}_generic`), e.claimed ? 'success' : 'info')
}

// so the next visit only waits for the extension where it was seen
const SEEN_KEY = 'unblock.hasConnect'
export const wasHere = () => read(SEEN_KEY, false)

export function startConnect() {
  subscribeSession(() => connect.setSiteLogin(getSession().login))
  connect.setSiteLogin(getSession().login)
  let was: ConnectState['availability'] = 'idle'
  connect.onChange(() => {
    const { availability } = connect.state()
    setExtProxies(proxySlots(raw()))
    keepEvents()
    if (availability === was) return
    was = availability
    if (availability === 'on') void connect.refreshStatus()
    if (availability !== 'detecting') write(SEEN_KEY, availability === 'on')
  })
  connect.onEvent((e) => void onEvent(e))
  // the engine's link on the chat's drops card
  document.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-action="drops-page"]')) openConnect('drops')
  })
  document.addEventListener('visibilitychange', keepEvents)
  setInterval(keepEvents, EVENTS_KEEP_EVERY)
  connect.start()
}
