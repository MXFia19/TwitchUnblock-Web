// Teclas que el reproductor del motor no tiene, o hace distinto, siguiendo la
// lista de Emil Kowalski sobre el reproductor de YouTube: saltos de 5 s que se
// suman.
import type { EnginePlayer } from './engine-player'

const SKIP_S = 5
/** Pulsaciones más juntas que esto cuentan como un solo salto. */
const CHAIN_MS = 800

/** `isActive` es la misma condición que usa el motor para sus teclas. */
export function addShortcuts(player: EnginePlayer, isActive: () => boolean) {
  const skip = chainedSkip(player)

  const isOurs = (e: KeyboardEvent) =>
    !e.ctrlKey && !e.metaKey && !e.altKey && isActive()
    && !(e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]'))

  // En captura: antes que el motor, que ignora lo que ya viene atendido.
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !isOurs(e)) return
    const run = {
      arrowleft: () => skip(-SKIP_S),
      arrowright: () => skip(SKIP_S),
    }[e.key.toLowerCase()]
    if (!run) return
    e.preventDefault()
    run()
    player.showUI()
  }, true)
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
