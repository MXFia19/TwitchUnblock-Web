// where the live comes from: the sources are tried in this order until one answers
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { connect } from './connect'
import { playerPrefs, subscribePrefs } from './engine'

export const sourceOrder = (): string[] => api.liveSourceOrder()
export const isProxyFirst = () => Boolean(api.isProxySource(sourceOrder()[0]))

/** the live on screen */
type Player = { restart: () => void; source: () => string | null | undefined }
let onScreen: Player | null = null

export function followSources(player: Player) {
  onScreen = player
  return () => { if (onScreen === player) onScreen = null }
}

function save(order: string[]) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.liveSourceOrder = api.sourceOrderToSave(order)
  prefs.liveSource = null
  savePrefs()
}

/** the live only restarts when the first one changes */
export function moveSource(id: string, by: 1 | -1) {
  const order = sourceOrder()
  const at = order.indexOf(id)
  const first = order[0]
  if (at < 0 || !(at + by in order)) return
  order.splice(at + by, 0, ...order.splice(at, 1))
  save(order)
  if (order[0] !== first) onScreen?.restart()
}

/** from the player: it goes first. chosen again, it gets another try if a different one plays */
export function pickSource(id: string) {
  save([id, ...sourceOrder().filter((x) => x !== id)])
  if (id !== onScreen?.source()) onScreen?.restart()
}

// ── your own servers, up to five ──

/** null for the site's sources, and with no address */
export const ownAddress = (id: string): string | null => api.customSourceFor(id)
export const hasRoom = () => api.CUSTOM_SOURCE_IDS.some((id) => !ownAddress(id))

function setAddress(id: string, address: string | null) {
  const { prefs } = playerPrefs()
  const [first, ...others] = api.CUSTOM_SOURCE_IDS.map((x) => (x === id ? address : ownAddress(x)))
  prefs.customSource = first
  prefs.customSources = others
}

/** goes first. false: not an address the site can ask */
export function addSource(text: string) {
  const address: string | null = api.customSourceBase(text)
  if (!address) return false
  const ids = api.CUSTOM_SOURCE_IDS
  const id = ids.find((x) => ownAddress(x) === address) ?? ids.find((x) => !ownAddress(x))
  if (!id) return false
  setAddress(id, address)
  pickSource(id)
  return true
}

export function removeSource(id: string) {
  const [first] = sourceOrder()
  setAddress(id, null)
  save(sourceOrder().filter((x) => x !== id))
  if (id === first) onScreen?.restart()
}

// the server's list and the extension's proxies change it too
const subscribe = (fn: () => void) => {
  const offPrefs = subscribePrefs(fn)
  const offConnect = connect.onChange(fn)
  addEventListener('tu-sources', fn)
  return () => { offPrefs(); offConnect(); removeEventListener('tu-sources', fn) }
}
export const useSources = () => useSyncExternalStore(subscribe, () => sourceOrder().join()).split(',')

/** the engine asks once an hour at most */
export function startSources() {
  void api.refreshSources()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void api.refreshSources() })
}

// ── window ──

let isOpen = false
const openListeners = new Set<() => void>()
const setOpen = (next: boolean) => { isOpen = next; openListeners.forEach((fn) => fn()) }
const subscribeOpen = (fn: () => void) => { openListeners.add(fn); return () => { openListeners.delete(fn) } }
export const useSourcesOpen = () => useSyncExternalStore(subscribeOpen, () => isOpen)
export const openSources = () => setOpen(true)
export const closeSources = () => setOpen(false)
