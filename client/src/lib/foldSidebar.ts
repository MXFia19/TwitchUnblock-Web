import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'
import { glide } from './glide'

const ID = 'fold'

/** the sidebar opens or closes: its edge slides, what is inside stays still, and the photos take the
 *  room of the texts between them. transforms only: with its width safari froze for a quarter of a second */
export function foldSidebar(change: () => void) {
  const slot = document.querySelector<HTMLElement>('.side-slot')
  if (!slot?.offsetWidth || isStill() || document.hidden) return glide(change)
  const aside = slot.querySelector('aside')!
  const list = aside.querySelector<HTMLElement>('.t-skel-content')!
  const end = slot.querySelector<HTMLElement>('.side-end > div')!
  const edge = () => new DOMMatrix(getComputedStyle(end).transform).m41
  const topOf = (el: Element) => el.getBoundingClientRect().y

  const from = edge()
  const view = list.getBoundingClientRect()
  const before = new Map([...list.querySelectorAll('li:has(> a)')].map((row) => [row, topOf(row)]))
  glide(change)
  for (const move of slot.getAnimations({ subtree: true })) if (move.id === ID) move.cancel()

  const to = edge()
  const rows = [...before].map(([row, y]) => ({ row, y, now: topOf(row) })).filter(({ y, now }) => y !== now && Math.min(y, now) < view.bottom && Math.max(y, now) > view.top - 60)
  const width = `${end.offsetWidth}px`
  const timing = { id: ID, duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
  const slide = (el: Element, a: number, b: number, extra = {}) => el.animate([{ transform: `translateX(${a}px)`, ...extra }, { transform: `translateX(${b}px)`, ...extra }], timing)
  slide(end, from, to)
  // wide until it ends
  slide(aside, from, to, { width })
  for (const el of aside.querySelectorAll('[data-still]')) slide(el, -from, -to)
  for (const { row, y, now } of rows) row.animate([{ transform: `translateY(${y - now}px)` }, { transform: 'none' }], timing)
}
