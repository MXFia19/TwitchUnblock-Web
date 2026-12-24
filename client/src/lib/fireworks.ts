import confetti from 'canvas-confetti'

const LASTS_MS = 5000
const EVERY_MS = 250

/** the accent's own shades and two paler ones. confetti only takes hex */
function accentColors() {
  const css = getComputedStyle(document.documentElement)
  const [deep, accent, light] = ['--accent-deep', '--color-accent', '--accent-light'].map((name) => css.getPropertyValue(name).trim())
  return [deep, accent, light, paler(light, 0.45), paler(light, 0.75)]
}
const paler = (hex: string, by: number) =>
  `#${[1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * by).toString(16).padStart(2, '0') }).join('')}`

const between = (min: number, max: number) => Math.random() * (max - min) + min

/** Fireworks from Magic UI: bursts on both sides of the page, fewer each time */
export function fireworks() {
  const canvas = document.createElement('canvas')
  canvas.className = 'pointer-events-none fixed inset-0 z-50 size-full'
  canvas.ariaHidden = 'true'
  document.body.append(canvas)
  const fire = confetti.create(canvas, { resize: true, disableForReducedMotion: true })
  const colors = accentColors()
  const end = Date.now() + LASTS_MS
  let falling: Promise<unknown> | null = null
  const timer = setInterval(() => {
    const left = end - Date.now()
    if (left <= 0) {
      clearInterval(timer)
      void Promise.resolve(falling).then(() => canvas.remove())
      return
    }
    for (const [from, to] of [[0.1, 0.3], [0.7, 0.9]]) {
      falling = fire({ startVelocity: 30, spread: 360, ticks: 60, colors, particleCount: 50 * (left / LASTS_MS), origin: { x: between(from, to), y: Math.random() - 0.2 } })
    }
  }, EVERY_MS)
}
