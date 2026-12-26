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

/** a class: only it can measure right before the page changes */
export class MiniMove extends Component<MoveProps> {
  getSnapshotBeforeUpdate(was: MoveProps) {
    const { isMini, frame } = this.props
    // a channel's pages move by themselves (router.ts)
    const isMoved = was.isMini === isMini || isStill() || document.hidden || document.documentElement.hasAttribute('data-channel-move')
    return isMoved ? null : frame.current?.getBoundingClientRect() ?? null
  }

  componentDidUpdate(_: MoveProps, __: unknown, from: DOMRect | null) {
    const frame = this.props.frame.current
    if (!frame || !from) return
    const { x, y, scale, origin } = wayBack(frame, from, frame.getBoundingClientRect())
    const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
    // over the chat on its way
    const zIndex = 30
    frame.animate([
      { transform: `translate(${x}px, ${y}px) scale(${scale})`, transformOrigin: origin, zIndex },
      { transform: 'none', transformOrigin: origin, zIndex },
    ], timing)
    if (this.props.isMini) return
    for (const el of frame.closest('main')?.querySelectorAll('[data-glide]') ?? []) {
      if (el !== frame) el.animate([{ opacity: 0 }, {}], timing)
    }
  }

  render() {
    return null
  }
}
