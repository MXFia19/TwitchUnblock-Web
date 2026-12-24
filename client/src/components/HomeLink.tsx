import type { PointerEvent } from 'react'
import { PATHS } from '../router'
import { Logo } from './Logo'

const GAP = 20
const EDGE = 8

/** the logo. under the mouse its name comes out and the bar moves over, when there is room */
export function HomeLink() {
  return (
    <a
      href={PATHS.home}
      aria-label="TwitchUnblock"
      onPointerEnter={showName}
      onPointerLeave={(e) => e.currentTarget.closest('header')!.removeAttribute('data-named')}
      className="press relative grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-fg md:ml-[calc(max(0.75rem,env(safe-area-inset-left))-6px)]"
    >
      <Logo />
      <span aria-hidden="true" className="t-logo-name absolute start-full top-0 h-full overflow-hidden text-lg font-medium text-fg">
        <span className="flex h-full items-center whitespace-nowrap ps-2.5">TwitchUnblock</span>
      </span>
    </a>
  )
}

function showName({ currentTarget: link, pointerType }: PointerEvent<HTMLAnchorElement>) {
  if (pointerType !== 'mouse') return
  const header = link.closest('header')!
  const nav = header.querySelector('nav')!
  const search = header.querySelector<HTMLElement>('[data-tour="search"]')!
  const end = [...header.lastElementChild!.children].find((el) => el.getClientRects().length) as HTMLElement
  const isRtl = getComputedStyle(header).direction === 'rtl'
  // offsets ignore the transforms, so coming back halfway measures the same
  const from = (el: HTMLElement) => (isRtl ? -el.offsetLeft - el.offsetWidth : el.offsetLeft)
  const to = (el: HTMLElement) => from(el) + el.offsetWidth
  const navBy = to(link) + (link.lastElementChild as HTMLElement).offsetWidth + GAP - from(nav)
  const searchBy = Math.max(0, to(nav) + navBy + GAP - from(search))
  if (!nav.offsetWidth || to(search) + searchBy + EDGE > from(end)) return
  const side = isRtl ? -1 : 1
  header.style.setProperty('--nav-by', `${navBy * side}px`)
  header.style.setProperty('--search-by', `${searchBy * side}px`)
  header.setAttribute('data-named', '')
}
