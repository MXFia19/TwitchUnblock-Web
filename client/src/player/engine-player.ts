// El Player del motor (public/assets/js/player.js) con tipos mínimos.
import { applyStatic as rawApplyStatic } from '../../../public/assets/js/i18n.js'
import { Player as RawPlayer } from '../../../public/assets/js/player.js'
import { followHidden } from '../lib/surface'
import { playerPrefs } from '../engine'
import { addShortcuts } from './shortcuts'

export type EnginePlayer = {
  video: HTMLVideoElement
  load: (o: { links: Record<string, string>; variants?: Record<string, unknown>; kind: 'live' | 'vod'; startAt?: number }) => void
  swapLinks: (links: Record<string, string>, variants?: Record<string, unknown>) => void
  setHeading: (o: { name?: string; title?: string; game?: string; avatar?: string }) => void
  /** Segundos de retraso de la imagen: el chat se sincroniza con esto. */
  chatDelay: () => number
  seekBy: (seconds: number) => void
  togglePiP: () => void
  /** Aviso breve al centro del video. */
  flash: (text: string) => void
  /** Muestra los controles un momento. */
  showUI: () => void
  /** Detiene la lectura (fin del directo): deja de pedir la lista. */
  stop: () => void
  /** Suelta el video. El motor puede volver a cargar otro después. */
  destroy: () => void
}

type Hooks = {
  fullscreenTarget: HTMLElement
  onError: () => void
  /** Relay caído: true si ya se cambió a otra fuente. */
  onWorkerDown: (base: string) => boolean
  isChatOpen: () => boolean
  onToggleChat: () => void
  /** Botón de teatro y tecla «t». */
  onTheatre: () => void
}

// El JSDoc de player.js no lista todas las opciones que lee (keysActive…).
const Player = RawPlayer as unknown as new (root: HTMLElement, o: Record<string, unknown>) => EnginePlayer

// Su JSDoc dice `root = document`, pero acepta cualquier nodo.
const applyStatic = rawApplyStatic as (root: ParentNode) => void

const noop = () => {}
const no = () => false

// El Player engancha escuchas a `document` y nunca las suelta: está hecho para
// vivir toda la visita, como en main.js. Por eso hay uno solo, que pasa de una
// página a otra; `active` es quién lo tiene ahora.
let shared: { root: HTMLElement; player: EnginePlayer } | null = null
let active: Hooks | null = null

/** Con el foco del teclado en un botón o enlace, Espacio lo activa a él y no
 *  pausa el video. */
const isSpaceForControl = () => {
  const key = (window.event as KeyboardEvent | undefined)?.key
  return key === ' ' && Boolean(document.activeElement?.matches(':is(a[href], button, select, summary, [role="button"]):focus-visible'))
}

/** Con el foco en un menú o una lista, las flechas son suyas. */
const isInMenu = () => Boolean(document.activeElement?.closest('select, [popover]'))

const areKeysActive = () => active !== null && !isSpaceForControl() && !isInMenu()

/** Las funciones que el motor llama sin `?.` (onFatal, onSlowRelay) llevan un
 *  valor seguro. */
function createShared() {
  const root = document.createElement('div')
  const player = new Player(root, {
    ...playerPrefs(),
    get fullscreenTarget() { return active?.fullscreenTarget },
    keysActive: areKeysActive,
    isChatOpen: () => active?.isChatOpen() ?? false,
    onToggleChat: () => active?.onToggleChat(),
    onTheatre: () => active?.onTheatre(),
    onFatal: no,
    onHalted: no,
    onSlowRelay: noop,
    onTime: noop,
    onError: () => active?.onError(),
    onWorkerDown: (base: string) => active?.onWorkerDown(base) ?? false,
  })
  // El Player deja data-i18n-title en sus botones; main.js los traduce así.
  applyStatic(root)
  const menu = root.querySelector<HTMLElement>('.p-menu')
  followHidden(menu, 'dropdown', 'bottom-right')
  addShortcuts(root, player, areKeysActive)
  spinnerPatience(root, player.video)
  if (menu) new MutationObserver(() => compressorAsSwitch(menu)).observe(menu, { childList: true })
  return { root, player }
}

/** El motor pinta el compresor como dos botones, «No» y «Sí»; se ve como un
 *  interruptor (player-skin.css) y así también lo anuncia un lector de pantalla. */
function compressorAsSwitch(menu: HTMLElement) {
  const now = menu.querySelector<HTMLElement>('[data-comp].on')
  const other = menu.querySelector<HTMLElement>('[data-comp]:not(.on)')
  if (!now || !other) return
  now.hidden = true
  other.setAttribute('role', 'switch')
  other.setAttribute('aria-checked', String(now.dataset.comp === '1'))
  other.setAttribute('aria-label', other.parentElement?.previousElementSibling?.textContent ?? '')
}

/** Ya empezado el video, un corte breve no enseña el indicador de carga
 *  (player-skin.css espera 300 ms); al abrir un directo sale enseguida. */
function spinnerPatience(root: HTMLElement, video: HTMLVideoElement) {
  video.addEventListener('playing', () => root.classList.add('has-played'))
  video.addEventListener('emptied', () => root.classList.remove('has-played'))
}

/** Pone el Player en `host` y lo entrega con su limpieza. */
export function mountPlayer(host: HTMLElement, hooks: Hooks): { player: EnginePlayer; release: () => void } {
  shared ??= createShared()
  const { root, player } = shared
  active = hooks
  host.appendChild(root)
  player.setHeading({})
  const release = () => {
    player.destroy()
    if (active === hooks) { active = null; root.remove() }
  }
  return { player, release }
}
