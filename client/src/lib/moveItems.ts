import { flushSync } from 'react-dom'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

/** runs a change that reorders the lists marked with data-moves, and slides each item to its new place.
 *  an item with a list inside stays still: its own items move */
export function moveItems(change: () => void) {
  if (isStill()) return change()
  const items = [...document.querySelectorAll('[data-moves] > li:not(:has([data-moves]))')]
  const before = items.map((el) => el.getBoundingClientRect())
  flushSync(change)
  const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
  const isInView = (r: DOMRect) => r.bottom > 0 && r.top < innerHeight
  // measured together: animating in between would force a layout for each one
  const after = items.map((el) => el.getBoundingClientRect())
  items.forEach((el, i) => {
    const x = before[i].x - after[i].x
    const y = before[i].y - after[i].y
    if (!el.isConnected || (!x && !y) || !(isInView(before[i]) || isInView(after[i]))) return
    el.animate([{ transform: `translate(${x}px, ${y}px)` }, {}], timing)
  })
}
