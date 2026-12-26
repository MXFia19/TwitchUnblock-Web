import { flushSync } from 'react-dom'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

const BOXES = 'button, a.press, header nav a, .hero-badge'
const ID = 'resize-box'

// rows skipped by content-visibility go first: measuring one lays it out
const isSeen = (el: Element) => {
  if (!el.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) return false
  const { top, bottom } = el.getBoundingClientRect()
  return bottom > 0 && top < innerHeight
}

// getBoundingClientRect would count transforms
const sizeOf = (el: Element) => {
  const { width, height } = getComputedStyle(el)
  return { width, height }
}
const isNear = (a: string, b: string) => Math.abs(parseFloat(a) - parseFloat(b)) < 1

/** card resize (01). reads everything, then writes: one by one would freeze the page */
export function resizeBoxes(change: () => void) {
  if (isStill()) return change()
  const boxes = [...document.querySelectorAll(BOXES)].filter(isSeen)
  const before = boxes.map(sizeOf)
  flushSync(change)
  // after measuring, so a quick second change starts from where the first one was
  for (const el of boxes) for (const a of el.getAnimations()) if (a.id === ID) a.cancel()
  const after = boxes.map(sizeOf)
  const timing = { id: ID, duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
  boxes.forEach((el, i) => {
    const from = before[i]
    const to = after[i]
    const isSameHeight = isNear(from.height, to.height)
    if (!el.isConnected || to.width === 'auto' || (isSameHeight && isNear(from.width, to.width))) return
    // on one line, or a long text would wrap until it fits
    const held = { overflow: 'clip', ...(isSameHeight && { whiteSpace: 'nowrap' }) }
    el.animate([{ ...from, ...held }, { ...to, ...held }], timing)
    // or the text is seen cut while its box opens
    el.animate([{ color: 'transparent' }, {}], { ...timing, duration: timing.duration / 2, easing: 'ease-out' })
  })
}
