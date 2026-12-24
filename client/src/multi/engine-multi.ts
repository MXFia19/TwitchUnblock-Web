// the engine's multi-live (multi.js): it plays the tiles. the page around them is ours
import { useSyncExternalStore } from 'react'
import * as multi from '../../../public/assets/js/multi.js'
import { rememberVideo, savedProgress, saveProgress } from '../engine'
import { subscribeLang, t } from '../i18n'
import { blurIn } from '../lib/blurIn'
import { iconSwap } from '../lib/iconSwap'
import { clearMedia, showMedia } from '../player/media-keys'
import { navigate, PATHS, replaceUrl } from '../router'
import { countPlay } from '../usage'
import { tileControls, type EngineTile } from './tile-controls'
import { tileHeader, type TileOwner } from './tile-header'

export const MAX_TILES = multi.MULTI_MAX as number

/** a stream, or a recorded video when `vod` is set */
export type Tile = {
  /** what the address says: the login, or v:<video> */
  key: string
  vod: string
  /** '' for a video whose channel is not known yet */
  login: string
  name: string
  avatar?: string
  title?: string
}

type Entry = { vod?: string; login?: string; channel?: string; name: string; title?: string }
type Meta = { title: string; lengthSeconds: number; previewThumbnailURL: string; owner: { displayName: string } | null } | null

/** by key. the engine only knows the names */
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

/** they go to the one that sounds */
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

/** one for the whole visit, like the player. the engine looks for it by id, so it never leaves the page */
const root = document.createElement('div')
root.id = 'multi'
root.hidden = true
root.innerHTML = '<div id="multi-grid"></div>'
const grid = root.firstElementChild as HTMLElement

const SAVE_EVERY_S = 5
const lastSave = new Map<string, number>()
const timeListeners = new Set<(key: string, seconds: number) => void>()

/** each second a recorded video plays, for its chat */
export function onTileTime(fn: (key: string, seconds: number) => void) {
  timeListeners.add(fn)
  return () => { timeListeners.delete(fn) }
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
      void tileHeader(tile.el, tile.entry, ({ name, avatar }, title) => {
        owners.set(tile.key, { name, avatar, title })
        refresh()
      })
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
  subscribeLang(dress)
  new ResizeObserver(remember).observe(grid)
}

/** puts the tiles in host and returns its cleanup */
export function mountMulti(host: HTMLElement) {
  host.append(root)
  return () => {
    multi.close({ url: false })
    clearMedia()
    document.body.append(root)
  }
}

/** plays the videos of an address, or the saved ones when it has none */
export function showMulti(videos: string[]) {
  const wanted = videos.map((v) => v.replace(/~.*/, '')).join()
  if (multi.isOpen() && (!wanted || wanted === state.tiles.map((x) => x.key).join())) return
  if (wanted) multi.openWith(videos)
  else multi.open()
}

/** adds a live channel, or takes it out */
export const toggleChannel = multi.toggle as (login: string, name: string) => void
/** a channel, or a video's link or number. false when it is neither */
export const addToMulti = multi.addInput as (text: string) => boolean
/** gives a tile the sound */
export const listenTo = multi.setAudible as (key: string) => void
/** with the time of each recorded video */
export const multiLink = multi.shareUrl as () => string
/** where a recorded video is, in seconds */
export const tilePosition = (tile: Tile) => multi.positionOf({ vod: tile.vod }) as number

const LABELS = { sound: 'unmute', earlier: 'multi_earlier', watch: 'multi_open', remove: 'multi_remove' }

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** names and animates what the engine draws */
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
/** its place in the layout: another animation may still be moving it (lib/glide.ts) */
const placeOf = (el: HTMLElement) => new DOMRect(el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight)
const measure = () => new Map([...grid.children].map((el) => [el, placeOf(el as HTMLElement)] as const))
function remember() { places = measure() }

/** tiles travel from where they were to their new place */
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
