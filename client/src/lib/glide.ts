import { flushSync } from 'react-dom'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

/** below it the chat is under the video and slides by itself (transitions.css) */
export const WIDE = matchMedia('(min-width: 64rem)')
/** videos keep their picture's shape */
const pictureOf = (r: DOMRect) => Math.min(r.width / 16, r.height / 9)

/** the videos, the chat and what is around them. any other page moves whole, except the fades at its
 *  edges (ScrollMask) */
function findPieces() {
  const pieces = [...document.querySelectorAll<HTMLElement>('[data-glide], .mtile')]
  if (pieces.length) return pieces
  const page = document.querySelector('main')?.children ?? []
  return ([...page] as HTMLElement[]).filter((el) => !el.classList.contains('sticky'))
}

type Move = { x: number; y: number; scale: number; origin: string }

/** how to put a piece back where it was */
function wayBack(el: HTMLElement, from: DOMRect, to: DOMRect): Move {
  if (el.matches('.watch-frame, .mtile')) {
    return { x: from.x + from.width / 2 - to.x - to.width / 2, y: from.y + from.height / 2 - to.y - to.height / 2, scale: pictureOf(from) / pictureOf(to), origin: 'center' }
  }
  const move = { x: from.x - to.x, y: from.y - to.y, scale: 1, origin: 'left' }
  const page = el.parentElement
  // a scrolled page grows from the corner on screen, not from its own
  return page?.tagName === 'MAIN' ? { ...move, scale: from.width / to.width, origin: `left ${page.getBoundingClientRect().y - to.y}px` } : move
}

let running: Animation[] = []

/** runs a change of layout and brings each piece from where it was. the layout changes only once and
 *  the rest is transforms: safari draws half the frames of anything that changes size.
 *  `more` reads what else has to move and returns how to start it: everything is read before anything
 *  starts, because each switch between the two costs a whole recalculation */
export function glide(change: () => void, more?: () => () => void) {
  if (isStill() || document.hidden) return change()
  const before = new Map(findPieces().map((el) => [el, el.getBoundingClientRect()]))
  flushSync(change)
  // a quick second click: they start from where they are
  for (const move of running) move.cancel()
  const pieces = findPieces().filter((el) => before.has(el))
  const moves = new Map(pieces.map((el) => {
    const from = before.get(el)!
    const to = el.getBoundingClientRect()
    return [el, from.width && to.width ? wayBack(el, from, to) : null]
  }))
  const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
  const startMore = more?.()

  running = []
  for (const [el, move] of moves) {
    if (!move) {
      // it was hidden
      running.push(el.animate([{ opacity: 0 }, {}], timing))
      continue
    }
    // a piece inside another one already moves with it
    const outer = moves.get(el.parentElement!.closest<HTMLElement>('[data-glide]')!)
    const x = move.x - (outer?.x ?? 0)
    const y = move.y - (outer?.y ?? 0)
    if (!x && !y && move.scale === 1) continue
    const transformOrigin = move.origin
    running.push(el.animate([{ transform: `translate(${x}px, ${y}px) scale(${move.scale})`, transformOrigin }, { transform: 'none', transformOrigin }], timing))
  }
  startMore?.()
}
