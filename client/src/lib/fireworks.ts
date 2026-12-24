import confetti from 'canvas-confetti'

const LASTS_MS = 5000
const EVERY_MS = 250
const VIOLETS = ['#5b34b5', '#7c4ddf', '#8d62ec', '#b79cf7', '#dccffd']

const between = (min: number, max: number) => Math.random() * (max - min) + min

/** Fireworks from Magic UI: bursts on both sides of the page, fewer each time */
export function fireworks() {
  const canvas = document.createElement('canvas')
  canvas.className = 'pointer-events-none fixed inset-0 z-50 size-full'
  canvas.ariaHidden = 'true'
  document.body.append(canvas)
  const fire = confetti.create(canvas, { resize: true, disableForReducedMotion: true })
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
      falling = fire({ startVelocity: 30, spread: 360, ticks: 60, colors: VIOLETS, particleCount: 50 * (left / LASTS_MS), origin: { x: between(from, to), y: Math.random() - 0.2 } })
    }
  }, EVERY_MS)
}
