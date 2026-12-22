// Teclas que el reproductor del motor no tiene, o hace distinto, siguiendo la
// lista de Emil Kowalski sobre el reproductor de YouTube: saltos de 5 s que se
// suman, nivel de volumen en pantalla e «i» para imagen en imagen.
import { icon } from '../../../public/assets/js/util.js'
import type { EnginePlayer } from './engine-player'

const SKIP_S = 5
/** Pulsaciones más juntas que esto cuentan como un solo salto. */
const CHAIN_MS = 800
const LEVEL_MS = 900

/** `isActive` es la misma condición que usa el motor para sus teclas. */
export function addShortcuts(root: HTMLElement, player: EnginePlayer, isActive: () => boolean) {
  const skip = chainedSkip(player)
  const showLevel = volumeLevel(root, player.video)

  const isOurs = (e: KeyboardEvent) =>
    !e.ctrlKey && !e.metaKey && !e.altKey && isActive()
    && !(e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]'))

  // En captura: antes que el motor, que ignora lo que ya viene atendido.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !isOurs(e)) return
    const run = {
      arrowleft: () => skip(-SKIP_S),
      arrowright: () => skip(SKIP_S),
      i: () => { if (!e.repeat) player.togglePiP() },
    }[e.key.toLowerCase()]
    if (!run) return
    e.preventDefault()
    run()
    player.showUI()
  }, true)

  // Después del motor, que es quien cambia el volumen.
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && isOurs(e)) showLevel()
  })
}

/** Cada pulsación salta 5 s; seguidas y en la misma dirección, el aviso
 *  muestra la suma: 5, 10, 15… */
function chainedSkip(player: EnginePlayer) {
  let total = 0
  let lastAt = 0
  return (step: number) => {
    const isChained = performance.now() - lastAt < CHAIN_MS && Math.sign(total) === Math.sign(step)
    total = isChained ? total + step : step
    lastAt = performance.now()
    player.seekBy(step)
    player.flash(`${total > 0 ? '+' : '−'}${Math.abs(total)} s`)
  }
}

/** Nivel de volumen arriba del video mientras se usan las flechas. */
function volumeLevel(root: HTMLElement, video: HTMLVideoElement) {
  const el = document.createElement('div')
  el.className = 'p-level'
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML = '<span class="p-level-icon"></span><span class="p-level-bar"><span></span></span><span class="p-level-n"></span>'
  root.append(el)
  const [iconBox, bar, number] = ['.p-level-icon', '.p-level-bar span', '.p-level-n'].map((s) => el.querySelector<HTMLElement>(s)!)
  let timer = 0
  return () => {
    const level = video.muted ? 0 : video.volume
    iconBox.innerHTML = icon(level ? 'volume' : 'mute', 18)
    bar.style.transform = `scaleX(${level})`
    number.textContent = String(Math.round(level * 100))
    el.classList.add('is-shown')
    clearTimeout(timer)
    timer = window.setTimeout(() => el.classList.remove('is-shown'), LEVEL_MS)
  }
}
