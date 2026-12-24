import { cssEase } from '../chat/chat-motion'
import { cssMs } from './cssMs'
import { glide } from './glide'

/** the section titles fold too, and bring in rows from below */
const BELOW_PX = 200

let running: Animation[] = []

/** the sidebar opens or closes: its edge slides, what is inside stays still, and the photos take the
 *  room of the texts between them. transforms only: with its width safari froze for a quarter of a second */
export function foldSidebar(change: () => void) {
  const slot = document.querySelector<HTMLElement>('.side-slot')
  if (!slot?.offsetWidth) return glide(change)
  const aside = slot.querySelector('aside')!
  const end = slot.querySelector<HTMLElement>('.side-end > div')!
  const edge = () => new DOMMatrix(getComputedStyle(end).transform).m41
  const topOf = (el: Element) => el.getBoundingClientRect().y

  const from = edge()
  const view = aside.getBoundingClientRect()
  // in order, so the rest are out of sight too
  const rows: { row: Element; y: number }[] = []
  for (const link of aside.querySelectorAll('li > a')) {
    const y = topOf(link)
    if (y > view.bottom + BELOW_PX) break
    if (y > view.top - 60) rows.push({ row: link.parentElement!, y })
  }

  glide(change, () => {
    for (const move of running) move.cancel()
    const to = edge()
    const moved = rows.map(({ row, y }) => ({ row, dy: y - topOf(row) })).filter(({ dy }) => dy)
    const width = `${end.offsetWidth}px`
    const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
    const slide = (el: Element, a: number, b: number, extra = {}) => el.animate([{ transform: `translateX(${a}px)`, ...extra }, { transform: `translateX(${b}px)`, ...extra }], timing)
    return () => {
      running = [
        slide(end, from, to),
        // wide until it ends
        slide(aside, from, to, { width }),
        ...[...aside.querySelectorAll('[data-still]')].map((el) => slide(el, -from, -to)),
        ...moved.map(({ row, dy }) => row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], timing)),
      ]
    }
  })
}
