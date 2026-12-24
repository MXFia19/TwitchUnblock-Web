import { flushSync } from 'react-dom'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

const ID = 'glide'
/** the videos, the chat and what is around them. any other page moves whole, except the fades at its
 *  edges (ScrollMask) */
const PIECES = '[data-glide], .mtile, main > :not(.sticky, :has([data-glide], .mtile))'
/** below it the chat is under the video and slides by itself (transitions.css) */
export const WIDE = matchMedia('(min-width: 64rem)')
/** videos keep their picture's shape */
const pictureOf = (r: DOMRect) => Math.min(r.width / 16, r.height / 9)

type Move = { x: number; y: number; scale: number; origin: string }

/** how to put a piece back where it was */
function wayBack(el: HTMLElement, from: DOMRect, to: DOMRect): Move {
  if (el.matches('.watch-frame, .mtile')) {
    return { x: from.x + from.width / 2 - to.x - to.width / 2, y: from.y + from.height / 2 - to.y - to.height / 2, scale: pictureOf(from) / pictureOf(to), origin: 'center' }
  }
  const move = { x: from.x - to.x, y: from.y - to.y, scale: 1, origin: 'left' }
  const page = el.parentElement?.closest('main') === el.parentElement ? el.parentElement : null
  // a scrolled page grows from the corner on screen, not from its own
  return page ? { ...move, scale: from.width / to.width, origin: `left ${page.getBoundingClientRect().y - to.y}px` } : move
}

/** runs a change of layout and brings each piece from where it was. the layout changes only once and
 *  the rest is transforms: safari draws half the frames of anything that changes size */
export function glide(change: () => void) {
  if (isStill() || document.hidden) return change()
  const find = () => [...document.querySelectorAll<HTMLElement>(PIECES)]
  const before = new Map(find().map((el) => [el, el.getBoundingClientRect()]))
  flushSync(change)
  const pieces = find().filter((el) => before.has(el))
  // a quick second click: they start from where they are
  for (const el of pieces) for (const move of el.getAnimations()) if (move.id === ID) move.cancel()
  const after = pieces.map((el) => el.getBoundingClientRect())
  const moves = new Map(pieces.map((el, i) => [el, before.get(el)!.width && after[i].width ? wayBack(el, before.get(el)!, after[i]) : null]))
  const timing = { id: ID, duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
  for (const [el, move] of moves) {
    if (!move) {
      // it was hidden
      el.animate([{ opacity: 0 }, {}], timing)
      continue
    }
    // a piece inside another one already moves with it
    const outer = moves.get(el.parentElement!.closest<HTMLElement>('[data-glide]')!)
    const x = move.x - (outer?.x ?? 0)
    const y = move.y - (outer?.y ?? 0)
    if (!x && !y && move.scale === 1) continue
    const transformOrigin = move.origin
    el.animate([{ transform: `translate(${x}px, ${y}px) scale(${move.scale})`, transformOrigin }, { transform: 'none', transformOrigin }], timing)
  }
}
