// keys the engine's player lacks, after Emil Kowalski's list: chained 5 s skips, volume level,
// i for picture in picture
import { icon } from '../../../public/assets/js/util.js'
import type { EnginePlayer } from './engine-player'

const SKIP_S = 5
/** closer than this, presses add up to one skip */
const CHAIN_MS = 800
const LEVEL_MS = 900

/** isActive: the same check the engine uses for its keys */
export function addShortcuts(root: HTMLElement, player: EnginePlayer, isActive: () => boolean) {
  const skip = chainedSkip(player)
  const showLevel = volumeLevel(root, player.video)

  const isOurs = (e: KeyboardEvent) =>
    !e.ctrlKey && !e.metaKey && !e.altKey && isActive()
    && !(e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]'))

  // capture: before the engine, which skips handled keys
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

  // after the engine, which changes the volume
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && isOurs(e)) showLevel()
  })
}

/** in the same direction the message adds up: 5, 10, 15… */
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
