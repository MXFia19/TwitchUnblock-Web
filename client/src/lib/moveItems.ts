import { flushSync } from 'react-dom'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

const ITEMS = '[data-moves] > li:not(:has([data-moves]))'
const STAGGER_MS = 30
const MAX_STEPS = 10
const sliding = new WeakMap<Element, Animation>()

const itemsIn = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(ITEMS)]
const isInView = (r: DOMRect) => r.width > 0 && r.bottom > 0 && r.top < innerHeight
const blurred = () => ({ opacity: 0, filter: `blur(${cssEase('--reveal-blur')})` })

/** call it before the change, and what it returns after: the items slide and the new ones blur in */
function trackItems(root: ParentNode) {
  const before = new Map(itemsIn(root).map((el) => [el, el.getBoundingClientRect()]))
  const loading = new Set(document.querySelectorAll('.t-skel:not(.is-revealed)'))
  return () => {
    // a quick second change starts from where they are
    for (const el of before.keys()) sliding.get(el)?.cancel()
    // measured together: animating in between forces a layout for each one
    const after = new Map(itemsIn(root).map((el) => [el, el.getBoundingClientRect()]))
    const slide = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
    const enter: KeyframeAnimationOptions = { duration: cssMs('--reveal-dur'), easing: cssEase('--reveal-ease'), fill: 'backwards' }
    let entered = 0
    for (const [el, to] of after) {
      const from = before.get(el)
      if (!from) {
        // cards have their own entrance, and a skeleton its reveal
        if (!isInView(to) || el.closest('.card-grid') || loading.has(el.closest('.t-skel')!)) continue
        el.animate([blurred(), {}], { ...enter, delay: Math.min(entered++, MAX_STEPS) * STAGGER_MS })
        continue
      }
      const x = from.x - to.x
      const y = from.y - to.y
      if ((!x && !y) || !(isInView(from) || isInView(to))) continue
      sliding.set(el, el.animate([{ transform: `translate(${x}px, ${y}px)` }, {}], slide))
    }
    return before
  }
}

/** slides the items of data-moves lists, but not one that holds a list: its own items move */
export function moveItems(change: () => void) {
  if (isStill()) return change()
  const play = trackItems(document)
  flushSync(change)
  play()
}

/** the same inside `root`, where the ones that left also blur out */
export function trackRows(root: HTMLElement) {
  const play = trackItems(root)
  return () => {
    const leaving = [...play()].filter(([el, rect]) => !el.isConnected && isInView(rect))
    if (!leaving.length) return
    const layer = document.createElement('ul')
    layer.inert = true
    layer.className = 'pointer-events-none absolute inset-0 overflow-hidden'
    root.append(layer)
    const base = layer.getBoundingClientRect()
    for (const [el, rect] of leaving) {
      Object.assign(el.style, { position: 'absolute', margin: '0', left: `${rect.x - base.x}px`, top: `${rect.y - base.y}px`, width: `${rect.width}px` })
      layer.append(el)
    }
    layer.animate([{}, blurred()], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease'), fill: 'forwards' }).onfinish = () => layer.remove()
  }
}
