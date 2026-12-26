import { Component, useSyncExternalStore, type RefObject } from 'react'
import { cssEase, isStill } from '../chat/chat-motion'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { cssMs } from '../lib/cssMs'
import { wayBack } from '../lib/glide'
import { closeMini, miniHref } from '../mini'
import { isPlaying, subscribePlaying, togglePlay } from '../player/engine-player'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { SiteBadge } from './SiteMark'

export type MiniInfo = { login: string; name: string; avatar: string; title?: string }

const BUTTON = 'press absolute grid place-items-center rounded-full bg-black/60 text-white hover:bg-black/80'

function close(frame: HTMLElement | null) {
  if (!frame || isStill()) return closeMini()
  const href = miniHref()
  const exit = frame.animate([{}, { opacity: 0, transform: 'scale(0.96)' }], { duration: 150, easing: cssEase('--resize-ease'), fill: 'forwards' })
  exit.onfinish = () => {
    // it can be back on its page by now
    if (href === miniHref()) closeMini()
    else exit.cancel()
  }
}

export function MiniControls({ href, info, frame }: { href: string; info: MiniInfo | null; frame: RefObject<HTMLElement | null> }) {
  const isOn = useSyncExternalStore(subscribePlaying, isPlaying)
  const label = t(isOn ? 'pause' : 'play')
  return (
    <div className="mini-controls absolute inset-0 text-white">
      <a href={href} aria-label={info?.name ?? ui('miniPlayer')} className="mini-shade absolute inset-0 flex items-end gap-2.5 p-3 max-md:p-2">
        {info && (
          <>
            <span className="relative shrink-0 max-md:hidden">
              <Avatar src={info.avatar} name={info.name} className="size-8" />
              <SiteBadge login={info.login} className="ring-black" />
            </span>
            <span className="min-w-0 flex-1 text-xs">
              <span className="block truncate font-medium">{info.name}</span>
              {info.title && <span className="block truncate text-white/75 max-md:hidden">{info.title}</span>}
            </span>
          </>
        )}
      </a>
      <button type="button" onClick={togglePlay} aria-label={label} title={label} className={cn(BUTTON, 't-pair inset-0 m-auto size-11', isOn && 'is-on')}>
        <Icon name="play-fill" />
        <Icon name="pause-fill" />
      </button>
      <button type="button" onClick={() => close(frame.current)} aria-label={t('close')} title={t('close')} className={cn(BUTTON, 'end-2 top-2 size-8')}>
        <Icon name="x" className="size-4" />
      </button>
    </div>
  )
}

type MoveProps = { isMini: boolean; frame: RefObject<HTMLElement | null> }
type Before = { rect: DOMRect; radius: number; around: Map<HTMLElement, DOMRect> }

/** the texts under the video, and the chat */
const aroundOf = (frame: HTMLElement) =>
  [frame.nextElementSibling, frame.closest('main')?.querySelector('.chat-slide')].filter((el) => el instanceof HTMLElement)
const radiusOf = (frame: HTMLElement) => parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0

/** a class: only it can measure right before the page changes */
export class MiniMove extends Component<MoveProps> {
  running: Animation[] = []

  getSnapshotBeforeUpdate(was: MoveProps): Before | null {
    const { isMini, frame: { current: frame } } = this.props
    // a channel's pages move by themselves (router.ts)
    if (!frame || was.isMini === isMini || isStill() || document.hidden || document.documentElement.hasAttribute('data-channel-move')) return null
    const rect = frame.getBoundingClientRect()
    return {
      rect,
      radius: radiusOf(frame) * (rect.width / frame.offsetWidth),
      around: new Map(aroundOf(frame).map((el) => [el, el.getBoundingClientRect()])),
    }
  }

  componentDidUpdate(_: MoveProps, __: unknown, before: Before | null) {
    const frame = this.props.frame.current
    if (!frame || !before) return
    // after measuring, so turning back halfway starts from where it is
    for (const move of this.running) move.cancel()
    const { x, y, scale } = wayBack(frame, before.rect, frame.getBoundingClientRect())
    const timing = { duration: cssMs('--mini-dur'), easing: cssEase('--mini-ease') }
    // each on its own: with anything else in it, Chrome does not move it on the graphics card
    const moves = [
      frame.animate([{ transform: `translate(${x}px, ${y}px) scale(${scale})` }, { transform: 'none' }], timing),
      frame.animate([{ borderRadius: `${before.radius / scale}px` }, { borderRadius: `${radiusOf(frame)}px` }], timing),
      // over the chat on its way
      frame.animate([{ zIndex: 30 }, { zIndex: 30 }], timing),
    ]
    const fades = aroundOf(frame).map((el) => (this.props.isMini ? this.leave(el, before.around.get(el)) : el.animate([{ opacity: 0 }, {}], { duration: 250, easing: 'ease-out' })))
    this.running = [...moves, ...fades]
    // once the new page is drawn, or its first frames are lost
    for (const move of moves) move.pause()
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const move of moves) if (move.playState === 'paused') move.play()
    }))
  }

  /** it fades where it was: without the video above, the texts go up */
  leave(el: HTMLElement, was?: DOMRect) {
    const now = el.getBoundingClientRect()
    const stay = { visibility: 'visible', transform: was ? `translate(${was.x - now.x}px, ${was.y - now.y}px)` : 'none' }
    return el.animate([{ ...stay, opacity: 1 }, { ...stay, opacity: 0 }], { duration: 150, easing: 'ease-out' })
  }

  componentWillUnmount() {
    for (const move of this.running) move.cancel()
  }

  render() {
    return null
  }
}
