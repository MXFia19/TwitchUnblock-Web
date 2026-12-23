// the player's controls over each tile. same markup and styles as the player (player-base.css,
// player-skin.css), on a video that the engine's multi-live loads and keeps going
import * as multi from '../../../public/assets/js/multi.js'
import { qualityText } from '../../../public/assets/js/player.js'
import { esc, icon } from '../../../public/assets/js/util.js'
import { formatClock, playerPrefs } from '../engine'
import { lang, subscribeLang, t } from '../i18n'
import { iconSwap } from '../lib/iconSwap'
import { popoverDropdown } from '../lib/surface'
import { pagedMenu } from '../player/settings-menu'
import { isTv } from '../tv/remote'

export type EngineTile = { key: string; entry: { vod?: string }; el: HTMLElement; video: HTMLVideoElement }

const HIDE_AFTER_MS = 2800
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
const MENU_PX = 312
const EDGE_PX = 12
let menus = 0

const isTouch = () => !isTv && !matchMedia('(pointer: fine)').matches

const html = (menuId: string) => `
  <div class="p-ui">
    <div class="p-shade"></div>
    <button class="p-big" type="button">${icon('play', 24)}</button>
    <div class="p-bottom">
      <div class="p-progress vod-only" role="slider" tabindex="0" aria-valuemin="0">
        <div class="p-track"><div class="p-buffer"></div><div class="p-played"></div></div>
        <div class="p-knob"></div>
        <div class="p-tip" hidden></div>
      </div>
      <div class="p-bar">
        <button class="p-btn p-play" type="button">${icon('play', 22)}</button>
        <button class="p-btn p-back vod-only" type="button">${icon('back10', 20)}<b>10</b></button>
        <button class="p-btn p-fwd vod-only" type="button">${icon('fwd10', 20)}<b>10</b></button>
        <div class="p-volume" data-tip-side="none">
          <button class="p-btn p-mute" type="button">${icon('mute', 21)}</button>
          <input class="p-vol" type="range" min="0" max="1" step="0.05">
        </div>
        <span class="p-time vod-only"></span>
        <button class="p-live live-only" type="button"><span class="dot"></span><span class="p-live-text"></span></button>
        <span class="p-spacer"></span>
        <button class="p-btn p-quality" type="button" popovertarget="${menuId}" aria-haspopup="menu">${icon('settings', 20)}<span class="p-q-speed"></span></button>
        <button class="p-btn p-pip" type="button">${icon('pip', 20)}</button>
        <button class="p-btn p-fs" type="button">${icon('maximize', 20)}</button>
      </div>
    </div>
  </div>
  <div id="${menuId}" class="p-menu t-dropdown" popover="auto" role="menu"></div>`

export function tileControls(engineTile: EngineTile) {
  const { key, entry, el, video } = engineTile
  const isVod = Boolean(entry.vod)
  const root = document.createElement('div')
  root.className = 'player'
  root.dataset.kind = isVod ? 'vod' : 'live'
  root.innerHTML = html(`tile-menu-${++menus}`)
  el.append(root)
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const isAudible = () => el.classList.contains('audible')
  const tile: Tile = { key, video, root, isVod, isAudible, $, length: () => multi.durationOf(engineTile) as number }

  const showUI = visibility(tile, el)
  volume(tile)
  if (isVod) progress(tile, showUI)
  gear(tile)

  const onPlay = () => {
    root.classList.toggle('paused', video.paused)
    for (const [selector, size] of [['.p-play', 22], ['.p-big', 24]] as const) {
      $(selector).innerHTML = icon(video.paused ? 'play' : 'pause', size)
      name($(selector), video.paused ? 'play' : 'pause')
    }
    // paused, a stream falls behind
    $('.p-live').classList.toggle('behind', video.paused)
  }
  for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, onPlay)
  for (const selector of ['.p-play', '.p-big', '.p-mute']) iconSwap($(selector))

  $('.p-play').addEventListener('click', () => multi.togglePlay(key))
  $('.p-big').addEventListener('click', () => multi.togglePlay(key))
  $('.p-live').addEventListener('click', () => { if (video.paused) multi.togglePlay(key) })
  $('.p-back').addEventListener('click', () => multi.seekBy(key, -10))
  $('.p-fwd').addEventListener('click', () => multi.seekBy(key, 10))
  $('.p-pip').addEventListener('click', () => void togglePiP(video))
  $('.p-fs').addEventListener('click', () => void toggleFullscreen(el, video))
  // the engine takes a click on the tile as asking for its sound, and a double one for fullscreen
  for (const event of ['click', 'dblclick']) root.addEventListener(event, (e) => e.stopPropagation())

  // the first click gives the sound, then it pauses like the player
  el.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-mt]')) return
    if (isTouch()) return
    if (isAudible() && !video.muted && playerPrefs().prefs.clickPause !== false) multi.togglePlay(key)
  })

  const translate = () => {
    onPlay()
    name($('.p-back'), 'back10')
    name($('.p-fwd'), 'fwd10')
    name($('.p-quality'), 'settings')
    name($('.p-pip'), 'pip')
    $('.p-live-text').textContent = t('live_now')
    $('.p-progress').setAttribute('aria-label', t('multi_seek'))
    syncFullscreen()
  }
  retranslate.set(el, translate)
  translate()
}

type Tile = {
  key: string
  video: HTMLVideoElement
  root: HTMLElement
  isVod: boolean
  isAudible: () => boolean
  /** in seconds, 0 while unknown */
  length: () => number
  $: <T extends HTMLElement = HTMLElement>(selector: string) => T
}

function name(button: HTMLElement, label: string) {
  button.title = t(label)
  button.setAttribute('aria-label', t(label))
}

// one listener for every tile: removed ones drop out by themselves
const retranslate = new Map<HTMLElement, () => void>()
subscribeLang(() => {
  for (const [el, run] of retranslate) {
    if (el.isConnected) run()
    else retranslate.delete(el)
  }
})

/** shown while the pointer moves, like the player. on touch a tap shows or hides them */
function visibility({ root, video, isAudible, $ }: Tile, el: HTMLElement) {
  let timer = 0
  const hide = () => {
    if (video.paused || root.matches('.scrubbing') || $('.p-menu').matches(':popover-open')) return
    if (isTv && el.contains(document.activeElement)) return
    if (matchMedia('(hover: hover)').matches && $('.p-bottom').matches(':hover')) return
    root.classList.remove('ui')
  }
  const show = () => {
    root.classList.add('ui')
    clearTimeout(timer)
    timer = window.setTimeout(hide, HIDE_AFTER_MS)
  }
  el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') show() })
  el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hide() })
  el.addEventListener('focusin', (e) => { if (e.target instanceof Element && e.target.matches(':focus-visible')) show() })
  if (isTv) el.addEventListener('focusout', (e) => { if (!(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) hide() })
  $('.p-menu').addEventListener('toggle', show)
  el.addEventListener('click', (e) => {
    if (!isTouch() || (e.target instanceof Element && e.target.closest('[data-mt]'))) return
    if (isAudible() && root.classList.contains('ui')) hide()
    else show()
  })
  return show
}

/** one level for all of them, the player's. raising it on a silent tile gives it the sound */
function volume({ key, video, isAudible, $ }: Tile) {
  const { prefs, savePrefs } = playerPrefs()
  const slider = $<HTMLInputElement>('.p-vol')
  video.volume = Number(prefs.volume ?? 1)
  const sync = () => {
    const level = video.muted ? 0 : video.volume
    $('.p-mute').innerHTML = icon(level ? 'volume' : 'mute', 21)
    name($('.p-mute'), level ? 'mute' : 'unmute')
    if (document.activeElement !== slider) slider.value = String(level)
    slider.style.setProperty('--fill', `${level * 100}%`)
  }
  video.addEventListener('volumechange', sync)
  $('.p-mute').addEventListener('click', () => {
    if (!video.volume) setLevel(0.5)
    multi.toggleSound(key)
  })
  slider.addEventListener('input', () => {
    const level = Number(slider.value)
    setLevel(level)
    if (level && (!isAudible() || video.muted)) multi.toggleSound(key)
  })
  slider.addEventListener('pointerup', () => slider.blur())
  sync()

  function setLevel(level: number) {
    prefs.volume = level
    savePrefs()
    for (const other of document.querySelectorAll<HTMLVideoElement>('.mtile > video')) other.volume = level
  }
}

/** the video only jumps on release: a jump per move would keep reloading */
function progress({ key, video, root, length, $ }: Tile, showUI: () => void) {
  const bar = $('.p-progress')
  const tip = $('.p-tip')
  const draw = (at: number) => {
    const total = length()
    const percent = total > 0 ? `${Math.min(100, (at / total) * 100)}%` : '0%'
    $('.p-played').style.width = percent
    $('.p-knob').style.left = percent
    $('.p-time').textContent = total > 0 ? `${formatClock(at)} / ${formatClock(total)}` : formatClock(at)
    bar.setAttribute('aria-valuemax', String(Math.round(total)))
    bar.setAttribute('aria-valuenow', String(Math.round(at)))
    bar.setAttribute('aria-valuetext', formatClock(at))
  }
  const sync = () => {
    if (root.classList.contains('scrubbing')) return
    draw(video.currentTime)
    const { buffered } = video
    const end = buffered.length ? buffered.end(buffered.length - 1) : 0
    $('.p-buffer').style.width = `${length() > 0 ? Math.min(100, (end / length()) * 100) : 0}%`
  }
  for (const event of ['timeupdate', 'seeking', 'durationchange', 'progress']) video.addEventListener(event, sync)

  const timeAt = (e: PointerEvent) => {
    const r = bar.getBoundingClientRect()
    return Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))) * length()
  }
  const hint = (e: PointerEvent) => {
    const r = bar.getBoundingClientRect()
    tip.hidden = !length()
    tip.textContent = formatClock(timeAt(e))
    const half = tip.offsetWidth / 2
    tip.style.left = `${Math.min(r.width - half, Math.max(half, e.clientX - r.left))}px`
  }
  bar.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    bar.setPointerCapture(e.pointerId)
    root.classList.add('scrubbing')
    draw(timeAt(e))
    hint(e)
  })
  bar.addEventListener('pointermove', (e) => {
    hint(e)
    if (root.classList.contains('scrubbing')) draw(timeAt(e))
  })
  bar.addEventListener('pointerleave', () => { tip.hidden = true })
  const release = (e: PointerEvent) => {
    if (!root.classList.contains('scrubbing')) return
    root.classList.remove('scrubbing')
    tip.hidden = true
    if (e.type === 'pointerup') multi.seekTo(key, timeAt(e))
    else sync()
    showUI()
  }
  bar.addEventListener('pointerup', release)
  bar.addEventListener('pointercancel', release)
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    // the engine moves the tile that sounds, which can be another
    e.stopPropagation()
    multi.seekBy(key, e.key === 'ArrowLeft' ? -10 : 10)
  })
}

/** quality, and speed for recorded videos. in the top layer: a small tile would clip it */
function gear({ key, video, isVod, $ }: Tile) {
  const menu = $('.p-menu')
  const button = $('.p-quality')
  pagedMenu(menu)
  popoverDropdown(menu)
  const speed = (rate: number) => `${rate.toLocaleString(lang())}×`

  const fill = () => {
    const { keys, current } = multi.qualitiesOf(key) as { keys: string[]; current: string }
    const option = (data: string, label: string, isOn: boolean) => `<button type="button" ${data} class="${isOn ? 'on' : ''}">${esc(label)}</button>`
    menu.innerHTML = `<div class="p-menu-title">${esc(t('quality'))}</div>`
      + keys.map((k) => option(`data-q="${esc(k)}"`, qualityText(k), k === current)).join('')
      + (isVod ? `<div class="p-menu-title">${esc(t('speed'))}</div>${SPEEDS.map((s) => option(`data-s="${s}"`, speed(s), s === video.playbackRate)).join('')}` : '')
  }
  button.addEventListener('click', (e) => {
    // ours instead of the browser's: the pages are measured right after filling, once visible
    e.preventDefault()
    if (menu.matches(':popover-open')) return menu.hidePopover()
    fill()
    place(menu, button)
    menu.showPopover()
  })
  menu.addEventListener('click', (e) => {
    const picked = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-q], [data-s]') : null
    if (!picked) return
    if (picked.dataset.q) multi.setQuality(key, picked.dataset.q)
    if (picked.dataset.s) {
      // the default one survives a change of source
      video.defaultPlaybackRate = video.playbackRate = Number(picked.dataset.s)
      $('.p-q-speed').textContent = video.playbackRate === 1 ? '' : speed(video.playbackRate)
    }
    menu.hidePopover()
  })
}

/** over the gear, or under it when there is more room */
function place(menu: HTMLElement, button: HTMLElement) {
  const r = button.getBoundingClientRect()
  const { clientWidth: width, clientHeight: height } = document.documentElement
  const isUp = r.top >= height - r.bottom
  menu.dataset.origin = isUp ? 'bottom-right' : 'top-right'
  Object.assign(menu.style, {
    right: `${Math.max(EDGE_PX, Math.min(width - r.right, width - MENU_PX - EDGE_PX))}px`,
    top: isUp ? 'auto' : `${r.bottom + EDGE_PX}px`,
    bottom: isUp ? `${height - r.top + EDGE_PX}px` : 'auto',
    maxHeight: `${(isUp ? r.top : height - r.bottom) - EDGE_PX * 2}px`,
  })
}

/** safari on iPhone has its own names for these two */
type AppleVideo = HTMLVideoElement & {
  webkitPresentationMode?: string
  webkitSetPresentationMode?: (mode: string) => void
  webkitEnterFullscreen?: () => void
}

async function togglePiP(video: AppleVideo) {
  try {
    if (video.webkitSetPresentationMode) video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture')
    else if (document.pictureInPictureElement === video) await document.exitPictureInPicture()
    else await video.requestPictureInPicture()
  } catch { /* the browser said no */ }
}

async function toggleFullscreen(el: HTMLElement, video: AppleVideo) {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
    else video.webkitEnterFullscreen?.()
  } catch { /* the browser said no */ }
}

function syncFullscreen() {
  for (const button of document.querySelectorAll<HTMLElement>('.mtile .p-fs')) {
    const isFull = Boolean(document.fullscreenElement?.contains(button))
    button.innerHTML = icon(isFull ? 'minimize' : 'maximize', 20)
    name(button, isFull ? 'exit_fullscreen' : 'fullscreen')
  }
}
document.addEventListener('fullscreenchange', syncFullscreen)
