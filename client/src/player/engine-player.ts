import { applyStatic as rawApplyStatic } from '../../../public/assets/js/i18n.js'
import { Player as RawPlayer } from '../../../public/assets/js/player.js'
import { blurIn } from '../lib/blurIn'
import { iconSwap } from '../lib/iconSwap'
import { rollWrites } from '../lib/roll-digits'
import { followHidden } from '../lib/surface'
import { openConnect } from '../connect'
import { playerPrefs } from '../engine'
import { openFeedback } from '../feedback'
import { pickSource } from '../sources'
import { subscribeLang } from '../i18n'
import { countAdBreak } from '../usage'
import { airedAt } from './aired-at'
import { liveBadge } from './live-badge'
import { liveBar } from './live-bar'
import { liveDelay } from './live-delay'
import { playKick } from './kick-video'
import { clearMedia, showMedia, type Heading } from './media-keys'
import type { QualityNote } from './quality-note'
import { settingsMenu } from './settings-menu'
import { addShortcuts } from './shortcuts'

export type EnginePlayer = {
  video: HTMLVideoElement
  kind: 'live' | 'vod'
  links: Record<string, string>
  load: (o: { links: Record<string, string>; variants?: Record<string, unknown>; kind: 'live' | 'vod'; startAt?: number; clip?: boolean }) => void
  swapLinks: (links: Record<string, string>, variants?: Record<string, unknown>, o?: { quality?: string | null }) => void
  setLiveSource: (id: string | null | undefined) => void
  liveSource: string | null
  setQualityNote: (note: QualityNote | null) => void
  /** call it before another source takes over */
  forgetAdBreaks: () => void
  setHeading: (o: Heading & { game?: string }) => void
  setChapters: (list: unknown[]) => void
  setMuted: (list: unknown[]) => void
  /** onRewind: seconds behind, true when it takes over */
  setLiveTimeline: (o: { startedAt: number; onRewind: (behind: number) => boolean } | null) => void
  setBackToLive: (fn: (() => void) | null) => void
  /** real time of day, in ms */
  setBroadcastStart: (ms: number | null) => void
  setStoryboard: (sb: unknown) => void
  /** seconds, for the chat to sync to */
  chatDelay: () => number
  /** seconds behind the broadcast */
  liveDelay: () => number
  togglePlay: () => void
  seekBy: (seconds: number) => void
  togglePiP: () => void
  setCompressor: (on: boolean) => void
  closeMenu: () => void
  debugInfo: () => string
  /** writes to the error log */
  flushHealth: () => void
  flash: (text: string) => void
  showUI: () => void
  stop: () => void
  /** it can load another video later */
  destroy: () => void
}

type Hooks = {
  fullscreenTarget: HTMLElement
  onError: () => void
  onTime?: (seconds: number, duration: number) => void
  /** true when another source took over */
  onWorkerDown: (base: string) => boolean
  /** seconds left, 0 once it ends */
  onAdState?: (left: number) => void
  /** for addresses that only the extension can read (hq.js) */
  accountText?: (url: string) => Promise<string>
  /** true when the usual source took over */
  onAccountFatal?: () => boolean
  /** no new segments. true when another source took over */
  onHalted?: () => boolean
  onReload?: () => void
  isChatOpen: () => boolean
  onToggleChat: () => void
  onTheatre: () => void
}

// its JSDoc misses some of the options it reads
const Player = RawPlayer as unknown as new (root: HTMLElement, o: Record<string, unknown>) => EnginePlayer

// its JSDoc says document, but it takes any node
const applyStatic = rawApplyStatic as (root: ParentNode) => void

const noop = () => {}

// the engine never drops its document listeners, so one player moves between pages
let shared: { root: HTMLElement; player: EnginePlayer } | null = null
let active: Hooks | null = null

const isSpaceForControl = () => {
  const key = (window.event as KeyboardEvent | undefined)?.key
  return key === ' ' && Boolean(document.activeElement?.matches(':is(a[href], button, select, summary, [role="button"]):focus-visible'))
}

const isInMenu = () => Boolean(document.activeElement?.closest('select, [popover]') || document.querySelector('dialog[open]'))

const isMini = () => Boolean(shared?.root.closest('[data-mini]'))

const areKeysActive = () => active !== null && !isMini() && !isSpaceForControl() && !isInMenu()

// the engine calls some of these without `?.`: they need a default
function createShared() {
  const root = document.createElement('div')
  const player = new Player(root, {
    ...playerPrefs(),
    get fullscreenTarget() { return active?.fullscreenTarget },
    keysActive: areKeysActive,
    isChatOpen: () => active?.isChatOpen() ?? false,
    onToggleChat: () => { if (!document.fullscreenElement) active?.onToggleChat() },
    onTheatre: () => active?.onTheatre(),
    hqText: (url: string) => active?.accountText?.(url) ?? Promise.reject(new Error('hq: none')),
    onFatal: () => active?.onAccountFatal?.() ?? false,
    onHalted: () => active?.onHalted?.() ?? false,
    onSlowRelay: noop,
    onSource: pickSource,
    onTime: (seconds: number, duration: number) => active?.onTime?.(seconds, duration),
    onError: () => active?.onError(),
    onAdBreak: countAdBreak,
    onAdState: (left: number) => active?.onAdState?.(left),
    onWorkerDown: (base: string) => active?.onWorkerDown(base) ?? false,
    onReport: () => openFeedback('bug'),
    onReload: () => active?.onReload?.(),
    // only the quality note asks for settings here
    onSettings: () => openConnect(),
  })
  const menu = root.querySelector<HTMLElement>('.p-menu')
  if (menu) settingsMenu(menu, player)
  applyStatic(root)
  subscribeLang(() => { applyStatic(root); translateControls(player) })
  followHidden(menu, 'dropdown', 'bottom-right')
  addShortcuts(root, player, areKeysActive)
  spinnerPatience(root, player.video)
  volumeSlider(root)
  liveBadge(root, player)
  liveBar(root, player)
  liveDelay(root, player)
  airedAt(root, player)
  mediaKeys(player)
  for (const el of root.querySelectorAll<HTMLElement>('.p-time, .p-live-text, .p-adbreak-sub')) rollWrites(el)
  for (const el of root.querySelectorAll<HTMLElement>('.p-play, .p-big, .p-mute')) iconSwap(el)
  return { root, player }
}

// texts the engine writes by state, which applyStatic cannot reach
function translateControls(player: EnginePlayer) {
  const engine = player as EnginePlayer & Record<'updateQualityLabel' | 'syncPlay' | 'syncVolume', () => void>
  engine.updateQualityLabel()
  engine.syncPlay()
  engine.syncVolume()
}

// once playing, a short drop shows no spinner
function spinnerPatience(root: HTMLElement, video: HTMLVideoElement) {
  video.addEventListener('playing', () => root.classList.add('has-played'))
  video.addEventListener('emptied', () => root.classList.remove('has-played'))
}

// it opens where the tooltip would be. letting go gives the keys back
function volumeSlider(root: HTMLElement) {
  const slider = root.querySelector<HTMLInputElement>('.p-vol')
  if (!slider?.parentElement) return
  slider.parentElement.dataset.tipSide = 'none'
  slider.addEventListener('pointerup', () => slider.blur())
}

function mediaKeys(player: EnginePlayer) {
  const { video } = player
  const setHeading = player.setHeading.bind(player)
  let heading: Heading = {}
  const show = () => {
    if (!heading.name && !heading.title) return clearMedia()
    showMedia(heading, {
      video,
      toggle: () => player.togglePlay(),
      seekBy: (seconds) => player.seekBy(seconds),
      seekTo: player.kind === 'live' ? undefined : (seconds) => { video.currentTime = seconds },
    })
  }
  player.setHeading = (next) => { setHeading(next); heading = next; show() }
  // the heading comes before the video, still with the previous one's kind
  video.addEventListener('loadedmetadata', show)
}

/** when the frame on screen went out, in ms */
export const frameTime = () => Math.round(Date.now() - (shared?.player.liveDelay() ?? 0) * 1000)

export const isLivePlaying = () => Boolean(active && shared?.player.kind === 'live' && !shared.player.video.paused)

export const isPlaying = () => Boolean(active && shared && !shared.player.video.paused)
export const togglePlay = () => shared?.player.togglePlay()
export function subscribePlaying(fn: () => void) {
  const video = shared?.player.video
  const types = ['play', 'pause', 'emptied']
  for (const type of types) video?.addEventListener(type, fn)
  return () => { for (const type of types) video?.removeEventListener(type, fn) }
}

export const playerReport = () => (active && shared ? shared.player.debugInfo() : null)
export const noteHealth = () => { if (active) shared?.player.flushHealth() }

/** a live from Kick, in place of load(). returns how to end it */
export function playKickLive(player: EnginePlayer, { slug, thumb, startedAt }: { slug: string; thumb: string; startedAt: string | null }) {
  const { video } = player
  const root = video.parentElement!
  player.load({ links: {}, kind: 'live' })
  // what plays can't be measured
  Object.assign(player, { health: null })
  root.classList.add('is-kick')
  const stop = playKick(video, slug, root.querySelector<HTMLElement>('.p-mute')!)
  video.poster = thumb
  // full, and not to be moved: Kick's player can't go back
  player.setLiveTimeline({ startedAt: Date.parse(startedAt ?? ''), onRewind: () => true })
  player.togglePlay()
  return () => {
    player.stop()
    stop()
    root.classList.remove('is-kick')
  }
}

export function mountPlayer(host: HTMLElement, hooks: Hooks): { player: EnginePlayer; release: () => void } {
  shared ??= createShared()
  const { root, player } = shared
  active = hooks
  host.appendChild(root)
  blurIn(player.video)
  player.setHeading({})
  const release = () => {
    player.destroy()
    if (active === hooks) { active = null; root.remove(); player.setHeading({}) }
  }
  return { player, release }
}
