// tv mode: the engine's remote control (tv.js) over this interface. it moves the focus, this
// tells it what is open and where back leads
import {
  candidates, escape, exitApp, focusEl, historyBack, initTv as rawInitTv, later, lock, showControls, tvMode, visible,
} from '../../../public/assets/js/tv.js'
import { ENGINE_LAYERS } from '../lib/useTheatre'
import { navigate, PATHS, routeOf } from '../router'
import './tv.css'

export const isTv = tvMode !== null

const $ = (selector: string, root: ParentNode = document) => root.querySelector<HTMLElement>(selector)
const last = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].at(-1)

const popover = () => last('[popover="auto"]:popover-open')
const engineLayer = () => last(ENGINE_LAYERS)
const active = () => document.activeElement as HTMLElement | null

/** null when a message covers it. the tiles of the multi-live are chosen one by one instead */
const player = () => ($('main .watch-message') ? null : $('main .player:not(.mtile *)'))

/** where the arrows move: what is on top, or the page */
const scope = () =>
  $('dialog[open]') ?? popover() ?? engineLayer() ?? (document.fullscreenElement as HTMLElement | null) ?? document.body

/** the video or the first card, before the buttons and the bars. null while it loads */
function first(root: HTMLElement): HTMLElement | null {
  if (root !== document.body && !root.matches(':fullscreen')) return null
  const main = $('main')
  if (!main || $('.t-skel:not(.is-revealed)', main)) return player()
  const reachable = (candidates(main) as HTMLElement[]).filter(visible)
  return player() ?? reachable.find((el) => el.closest('.hero, .card-grid, .mtile')) ?? reachable[0] ?? null
}

function scroller(el: Element) {
  for (let box = el.parentElement; box; box = box.parentElement) {
    if (box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)) return box
  }
  return $('main')
}

/** the gear menu goes back a page first */
function closeEngineLayer(layer: HTMLElement) {
  const backRow = $('.p-page[data-page-id="2"]:not([inert]) button', layer)
  if (backRow) return backRow.click()
  const opener = layer.matches('.p-menu') ? $(layer.dataset.kind === 'chapters' ? '.p-chapters' : '.p-quality') : null
  escape()
  if (!opener) return void later()
  showControls(player())
  focusEl(opener, { reveal: false })
}

function closePopover(el: HTMLElement) {
  el.hidePopover()
  // the search field gets the focus back, without the tv's keyboard
  lock(active())
  later()
}

/** closes one thing per press, then leaves the page */
function back() {
  const dialog = $('dialog[open]') as HTMLDialogElement | null
  const open = popover()
  const layer = engineLayer()
  const root = player()
  if (dialog) { dialog.dispatchEvent(new Event('cancel', { cancelable: true })); later() }
  else if (open) closePopover(open)
  else if (layer) closeEngineLayer(layer)
  else if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); later() }
  else if (root?.matches('.ui:not(.paused)') && $('.p-ui', root)?.contains(active())) {
    root.classList.remove('ui')
    focusEl(root, { reveal: false })
  }
  else if ($('main .player, main .mtile') && document.documentElement.hasAttribute('data-theatre')) { escape(document.body); later() }
  else if (routeOf(new URL(location.href))?.page === 'home') leaveHome()
  else historyBack()
  return true
}

/** to the top first, then out of the app */
function leaveHome() {
  const main = $('main')
  const top = first(document.body)
  if (main && top && (main.scrollTop > 0 || active() !== top)) {
    main.scrollTo(0, 0)
    focusEl(top, { reveal: false })
  } else if (tvMode === 'webos') exitApp()
}

const page = { scope, player, first, scroller, back, home: () => navigate(PATHS.home) }

const initTv = rawInitTv as unknown as (own: typeof page) => void
export const startRemote = () => initTv(page)
