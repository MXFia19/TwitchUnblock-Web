type Box = { left: number; top: number; right: number; bottom: number }

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** what shows of an element, inside whatever scrolls or clips it */
function visibleBox(el: Element) {
  const { left, top, right, bottom } = el.getBoundingClientRect()
  const box: Box = { left: Math.max(left, 0), top: Math.max(top, 0), right: Math.min(right, innerWidth), bottom: Math.min(bottom, innerHeight) }
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (getComputedStyle(p).overflow === 'visible') continue
    const r = p.getBoundingClientRect()
    box.left = Math.max(box.left, r.left)
    box.top = Math.max(box.top, r.top)
    box.right = Math.min(box.right, r.right)
    box.bottom = Math.min(box.bottom, r.bottom)
  }
  return box
}

function visibleVideos() {
  const boxes: Box[] = []
  for (const video of document.querySelectorAll('video')) {
    const box = visibleBox(video)
    if (box.left < box.right && box.top < box.bottom && !boxes.some((b) => overlaps(b, box))) boxes.push(box)
  }
  return boxes
}

const clockwise = ({ left, top, right, bottom }: Box) => `M${left} ${top}H${right}V${bottom}H${left}Z`
const counterclockwise = ({ left, top, right, bottom }: Box) => `M${left} ${top}V${bottom}H${right}V${top}Z`

/** the page minus the videos, plus the menus open over them (opposite directions cancel out) */
function pageWithoutVideos(videos: Box[]) {
  const page = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
  const menus = [...document.querySelectorAll(':popover-open')].map((el) => el.getBoundingClientRect())
  return `path('${clockwise(page)}${videos.map(counterclockwise).join('')}${menus.map(clockwise).join('')}')`
}

let running: ViewTransition | null = null

/** the whole page fades to how it looks after the change. a still copy of a playing video would show
    twice, so it is cut out of the old picture (transitions.css) */
export function crossfade(change: () => void) {
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (isStill || !document.startViewTransition) return change()
  const videos = visibleVideos()
  // on phones the picture also covers the browser's bars, so the cut would land off the video
  if (videos.length && matchMedia('(pointer: coarse)').matches) return change()
  const root = document.documentElement
  root.style.setProperty('--fade-cut', videos.length ? pageWithoutVideos(videos) : 'none')
  const fade = document.startViewTransition(change)
  running = fade
  // a quick second change ends the first one early, and has its own cut
  fade.finished.finally(() => { if (running === fade) root.style.removeProperty('--fade-cut') })
}
