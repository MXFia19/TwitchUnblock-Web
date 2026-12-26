import { createElement, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import * as multi from '../../../public/assets/js/multi.js'
import { OfflineArt } from '../components/OfflineArt'
import { rememberVideo, savedProgress, saveProgress } from '../engine'
import { subscribeLang, t } from '../i18n'
import { isKick } from '../kick'
import { blurIn } from '../lib/blurIn'
import { iconSwap } from '../lib/iconSwap'
import { playKick } from '../player/kick-video'
import { clearMedia, showMedia } from '../player/media-keys'
import { navigate, PATHS, replaceUrl } from '../router'
import { countPlay } from '../usage'
import { countWatching } from '../watch-time'
import { tileControls, type EngineTile } from './tile-controls'
import { askKick, tileHeader, type TileOwner } from './tile-header'

export const MAX_TILES = multi.MULTI_MAX as number

export type Tile = {
  /** as in the address: the login, or v:<video> */
  key: string
  vod: string
  /** empty while the channel of a video is not known */
  login: string
  name: string
  avatar?: string
  title?: string
}

type Entry = { vod?: string; login?: string; channel?: string; name: string; title?: string }
type Meta = { title: string; lengthSeconds: number; previewThumbnailURL: string; owner: { displayName: string } | null } | null

const owners = new Map<string, TileOwner & { title: string }>()
const videos = new Map<string, HTMLVideoElement>()

const toTile = (e: Entry): Tile => ({
  key: multi.keyOf(e) as string,
  vod: e.vod ?? '',
  login: e.login ?? e.channel ?? '',
  name: e.name || e.login || e.vod || '',
  ...owners.get(multi.keyOf(e) as string),
})

export type MultiState = { tiles: Tile[]; /** key of the one that sounds */ audible: string }

let state: MultiState = { tiles: [], audible: '' }
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
function update(next: Partial<MultiState>) {
  state = { ...state, ...next }
  for (const fn of listeners) fn()
  mediaKeys()
}

function mediaKeys() {
  const tile = state.tiles.find((x) => x.key === state.audible)
  const video = videos.get(state.audible)
  if (!multi.isOpen()) return
  if (!tile || !video) return clearMedia()
  const { key, vod } = tile
  showMedia(tile, {
    video,
    toggle: () => multi.togglePlay(key),
    ...(vod && { seekBy: (seconds) => multi.seekBy(key, seconds), seekTo: (seconds) => multi.seekTo(key, seconds) }),
  })
}

export const useMulti = () => useSyncExternalStore(subscribe, () => state)

// the engine looks for it by id, so it never leaves the page
const root = document.createElement('div')
root.id = 'multi'
root.hidden = true
root.innerHTML = '<div id="multi-grid"></div>'
const grid = root.firstElementChild as HTMLElement

const SAVE_EVERY_S = 5
const lastSave = new Map<string, number>()
const timeListeners = new Set<(key: string, seconds: number) => void>()

export function onTileTime(fn: (key: string, seconds: number) => void) {
  timeListeners.add(fn)
  return () => { timeListeners.delete(fn) }
}

function drawOffline({ el, state: message }: EngineTile) {
  if (message !== t('multi_offline')) return
  const art = document.createElement('div')
  art.className = 'mt-art'
  createRoot(art).render(createElement(OfflineArt))
  el.querySelector('.mt-state')?.prepend(art)
}

const refresh = () => update({ tiles: (multi.entries() as Entry[]).map(toTile) })

export function startMulti() {
  document.body.append(root)
  multi.init({
    isPage: true,
    onChange: refresh,
    onAudible: (e: Entry | null) => update({ audible: e ? toTile(e).key : '' }),
    onTile: (tile: EngineTile & { entry: Entry }) => {
      videos.set(tile.key, tile.video)
      tileControls(tile)
      const login = tile.entry.login ?? ''
      if (isKick(login)) {
        tile.el.querySelector('.player')!.classList.add('is-kick')
        playKick(tile.video, login.slice(5), tile.el.querySelector<HTMLElement>('.p-mute')!)
        // Kick's speaker can turn it on too
        tile.video.addEventListener('volumechange', () => { if (!tile.video.muted && state.audible !== tile.key) listenTo(tile.key) })
      }
      void tileHeader(tile.el, tile.entry, ({ name, avatar }, title) => {
        owners.set(tile.key, { name, avatar, title })
        refresh()
      })
    },
    onState: drawOffline,
    getKick: async (login: string) => {
      const channel = await askKick(login)
      const video = videos.get(login)
      if (video && channel?.stream) video.poster = channel.stream.thumb
      return { links: channel?.stream ? { live: login } : {} }
    },
    onList: () => { dress(); glide() },
    onUrl: (path: string | null) => replaceUrl(path ?? PATHS.multi()),
    onWatch: (e: Entry, at: number | null) => navigate(e.vod ? PATHS.video(e.vod, '', at ?? 0) : PATHS.channel(e.login ?? '')),
    resume: savedProgress,
    onVodCount: (isOk: boolean) => countPlay(isOk ? 'vod' : 'vod_fail'),
    onVodStart: (e: Entry, meta: Meta) => {
      const id = e.vod ?? ''
      rememberVideo({ id, title: meta?.title || e.title || id, thumb: meta?.previewThumbnailURL ?? '', channel: { name: meta?.owner?.displayName || e.name } })
    },
    onVodTime: (e: Entry, seconds: number, length: number, { final, save }: { final: boolean; save: boolean }) => {
      const id = e.vod ?? ''
      for (const fn of timeListeners) fn(toTile(e).key, seconds)
      if (!save || seconds <= 0 || (!final && Math.abs(seconds - (lastSave.get(id) ?? 0)) <= SAVE_EVERY_S)) return
      lastSave.set(id, seconds)
      saveProgress(id, seconds, length)
    },
  } as unknown as Parameters<typeof multi.init>[0])
  countWatching(() => (multi.isOpen() ? state.tiles.map((tile) => [videos.get(tile.key), tile.login]) : []))
  subscribeLang(dress)
  new ResizeObserver(remember).observe(grid)
}

export function mountMulti(host: HTMLElement) {
  host.append(root)
  return () => {
    multi.close({ url: false })
    clearMedia()
    document.body.append(root)
  }
}

/** without videos it plays the saved ones */
export function showMulti(videos: string[]) {
  const wanted = videos.map((v) => v.replace(/~.*/, '')).join()
  if (multi.isOpen() && (!wanted || wanted === state.tiles.map((x) => x.key).join())) return
  if (wanted) multi.openWith(videos)
  else multi.open()
}

export const toggleChannel = multi.toggle as (login: string, name: string) => void
/** takes a channel, or a video's link or number. false when it is neither */
export const addToMulti = multi.addInput as (text: string) => boolean
export const listenTo = multi.setAudible as (key: string) => void
/** with the time of each recorded video */
export const multiLink = multi.shareUrl as () => string
/** in seconds */
export const tilePosition = (tile: Tile) => multi.positionOf({ vod: tile.vod }) as number

const LABELS = { sound: 'unmute', earlier: 'multi_earlier', watch: 'multi_open', remove: 'multi_remove' }

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function dress() {
  for (const [action, label] of Object.entries(LABELS)) {
    for (const button of grid.querySelectorAll<HTMLElement>(`[data-mt="${action}"]`)) {
      button.title = t(label)
      button.setAttribute('aria-label', t(label))
    }
  }
  for (const tile of grid.querySelectorAll<HTMLElement>('.mtile:not([data-dressed])')) {
    tile.dataset.dressed = ''
    // not in css: it would run again when the tile changes places
    if (!isStill()) tile.animate([{ opacity: 0 }, {}], { duration: 400, easing: 'ease-in-out' })
    const sound = tile.querySelector<HTMLElement>('.mt-sound')
    if (sound) iconSwap(sound)
    const video = tile.querySelector('video')
    if (video) blurIn(video)
  }
}

let places = new Map<Element, DOMRect>()
// not the rect: another animation may still be moving it (lib/glide.ts)
const placeOf = (el: HTMLElement) => new DOMRect(el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight)
const measure = () => new Map([...grid.children].map((el) => [el, placeOf(el as HTMLElement)] as const))
function remember() { places = measure() }

function glide() {
  const before = places
  remember()
  if (isStill()) return
  for (const [el, to] of places) {
    const from = before.get(el)
    if (!from?.width || !to.width || (from.x === to.x && from.y === to.y && from.width === to.width)) continue
    const start = `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})`
    el.animate([{ transform: start, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
  }
}
