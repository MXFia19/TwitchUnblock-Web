// the engine's player (player.js), minimally typed
import { applyStatic as rawApplyStatic } from '../../../public/assets/js/i18n.js'
import { Player as RawPlayer } from '../../../public/assets/js/player.js'
import { blurIn } from '../lib/blurIn'
import { iconSwap } from '../lib/iconSwap'
import { followHidden } from '../lib/surface'
import { openConnect } from '../connect'
import { playerPrefs } from '../engine'
import { openFeedback } from '../feedback'
import { pickSource } from '../sources'
import { subscribeLang } from '../i18n'
import { countAdBreak } from '../usage'
import { liveBadge } from './live-badge'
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
  /** which one serves the stream, for the ad count */
  setLiveSource: (id: string | null | undefined) => void
  liveSource: string | null
  /** at the top of the quality menu, until the next video */
  setQualityNote: (note: QualityNote | null) => void
  /** before another source takes over */
  forgetAdBreaks: () => void
  /** over the video, and in the system's media controls */
  setHeading: (o: Heading & { game?: string }) => void
  setChapters: (list: unknown[]) => void
  setMuted: (list: unknown[]) => void
  /** the recording of this live, once it is loaded. onRewind: seconds behind, true when it takes over */
  setLiveTimeline: (o: { startedAt: number; onRewind: (behind: number) => boolean } | null) => void
  /** a button on a video opened from its live. null hides it */
  setBackToLive: (fn: (() => void) | null) => void
  /** real time of day, ms */
  setBroadcastStart: (ms: number | null) => void
  setStoryboard: (sb: unknown) => void
  /** how far behind the video is, in seconds. the chat syncs to it */
  chatDelay: () => number
  /** seconds behind the broadcast */
  liveDelay: () => number
  togglePlay: () => void
  seekBy: (seconds: number) => void
  togglePiP: () => void
  /** saves it and applies it */
  setCompressor: (on: boolean) => void
  closeMenu: () => void
  /** engine, quality, source and how playback is going, in one line */
  debugInfo: () => string
  /** writes how playback is going to the error log */
  flushHealth: () => void
  /** short message over the video */
  flash: (text: string) => void
  showUI: () => void
  /** stops loading, once the stream ends */
  stop: () => void
  /** the engine can load another video later */
  destroy: () => void
}

type Hooks = {
  fullscreenTarget: HTMLElement
  onError: () => void
  onTime?: (seconds: number, duration: number) => void
  /** true when another source took over */
  onWorkerDown: (base: string) => boolean
  /** seconds left of an ad break in the stream, 0 once it ends */
  onAdState?: (left: number) => void
  /** playlist of an address that only the extension can read (hq.js) */
  accountText?: (url: string) => Promise<string>
  /** that stream failed. true when the usual source took over */
  onAccountFatal?: () => boolean
  /** no new segments. true when another source took over */
  onHalted?: () => boolean
  /** the stream has to start over */
  onReload?: () => void
  isChatOpen: () => boolean
  onToggleChat: () => void
  /** button and the t key */
  onTheatre: () => void
}

// its JSDoc misses some of the options it reads
const Player = RawPlayer as unknown as new (root: HTMLElement, o: Record<string, unknown>) => EnginePlayer

// its JSDoc says document, but it takes any node
const applyStatic = rawApplyStatic as (root: ParentNode) => void

const noop = () => {}

// the player never drops its document listeners, so one instance moves between pages. `active`
// is who holds it now
let shared: { root: HTMLElement; player: EnginePlayer } | null = null
let active: Hooks | null = null

/** with a button focused, Space presses it and does not pause */
const isSpaceForControl = () => {
  const key = (window.event as KeyboardEvent | undefined)?.key
  return key === ' ' && Boolean(document.activeElement?.matches(':is(a[href], button, select, summary, [role="button"]):focus-visible'))
}

/** in a menu, a list or a dialog, the keys are its own */
const isInMenu = () => Boolean(document.activeElement?.closest('select, [popover]') || document.querySelector('dialog[open]'))

const areKeysActive = () => active !== null && !isSpaceForControl() && !isInMenu()

/** callbacks the engine calls without `?.` get a safe default */
function createShared() {
  const root = document.createElement('div')
  const player = new Player(root, {
    ...playerPrefs(),
    get fullscreenTarget() { return active?.fullscreenTarget },
    keysActive: areKeysActive,
    isChatOpen: () => active?.isChatOpen() ?? false,
    // full screen shows the video alone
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
  mediaKeys(player)
  for (const el of root.querySelectorAll<HTMLElement>('.p-play, .p-big, .p-mute')) iconSwap(el)
  return { root, player }
}

/** texts the engine writes by state: quality, pause and sound */
function translateControls(player: EnginePlayer) {
  const engine = player as EnginePlayer & Record<'updateQualityLabel' | 'syncPlay' | 'syncVolume', () => void>
  engine.updateQualityLabel()
  engine.syncPlay()
  engine.syncVolume()
}

/** once playing, a short drop shows no spinner. a new stream shows it at once */
function spinnerPatience(root: HTMLElement, video: HTMLVideoElement) {
  video.addEventListener('playing', () => root.classList.add('has-played'))
  video.addEventListener('emptied', () => root.classList.remove('has-played'))
}

/** it opens over the speaker, where the tooltip would be. letting go gives the keys back */
function volumeSlider(root: HTMLElement) {
  const slider = root.querySelector<HTMLInputElement>('.p-vol')
  if (!slider?.parentElement) return
  slider.parentElement.dataset.tipSide = 'none'
  slider.addEventListener('pointerup', () => slider.blur())
}

/** what is playing goes where its heading goes */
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

/** ms: when the frame on screen went out */
export const frameTime = () => Math.round(Date.now() - (shared?.player.liveDelay() ?? 0) * 1000)

export const isLivePlaying = () => Boolean(active && shared?.player.kind === 'live' && !shared.player.video.paused)

/** for the reports. null with no player on screen */
export const playerReport = () => (active && shared ? shared.player.debugInfo() : null)
export const noteHealth = () => { if (active) shared?.player.flushHealth() }

/** moves the player into host and returns its cleanup */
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
